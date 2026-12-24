import { isDefinitiveRejection } from "../utils/mutation-recovery";
import { useId, useRef, useState } from "react";
import { Basket, Camera, MapPin, Package, ShieldCheck } from "@phosphor-icons/react";
import type { FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { normalizeApiError } from "../../../services/api-error";
import { createListingSchema, createListingRequestSchema, editListingSchema } from "../schemas/listing-input.schemas";
import type {
  CreateListingInput,
  EditListingInput,
} from "../schemas/listing-input.schemas";
import type { Category, OwnedListing } from "../types/listing.types";
import {
  dietaryLabels,
  isQuantityOnly,
  toLocalDateTime,
} from "../utils/listing-format";
import { createIdempotencyKey } from "../utils/idempotency";

interface Props {
  categories: Category[];
  listing?: OwnedListing;
  onSubmit: (
    input: CreateListingInput | EditListingInput,
    key: string,
  ) => Promise<void>;
}

const control = "donor-workflow-control donor-form-control";

export function ListingForm({ categories, listing, onSubmit }: Props) {
  const fieldId = useId();
  const restricted = listing ? isQuantityOnly(listing) : false;

  const minimum = listing
    ? Math.max(1, listing.reservedQuantity + listing.collectedQuantity)
    : 1;

  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const busy = useRef(false);

  const request = useRef<{
    key: string;
    payload: string;
    createdAt: number;
  } | null>(null);

  function fieldError(name: string) {
    return errors[name] ? (
      <span id={`${fieldId}-${name}-error`} role="alert" className="donor-form-field-error">
        {errors[name]}
      </span>
    ) : null;
  }

  function errorDescription(name: string) {
    return errors[name] ? `${fieldId}-${name}-error` : undefined;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy.current) return;

    setErrors({});
    setMessage("");

    const data = new FormData(event.currentTarget);

    const text = (name: string) =>
      String(data.get(name) ?? "").trim();

    const date = (
      name: "preparedAt" | "packagedAt" | "pickupDeadline",
    ) => {
      const value = text(name);
      const original = listing?.[name];

      if (original && value === toLocalDateTime(original)) {
        return original;
      }

      return value ? new Date(value).toISOString() : null;
    };

    const totalQuantity = Number(text("totalQuantity"));

    if (!Number.isSafeInteger(totalQuantity) ||
        totalQuantity < minimum ||
        totalQuantity > 2147483647) {
      setErrors({
        totalQuantity: `Enter a whole number between ${minimum} and 2147483647.`,
      });
      return;
    }

    let payload: CreateListingInput | EditListingInput;
    const wasRetry = request.current !== null;

    try {
      if (restricted) {
        if (totalQuantity === listing?.totalQuantity && !request.current) {
          setMessage("No changes to save.");
          return;
        }

        payload = { totalQuantity };
      } else {
        const candidate = {
          title: text("title"),
          description: text("description"),
          categoryId: text("categoryId"),
          dietaryType: text("dietaryType"),
          allergenInformation: text("allergenInformation"),
          storageInformation: text("storageInformation"),
          handlingInstructions: text("handlingInstructions"),
          totalQuantity,
          preparedAt: date("preparedAt"),
          packagedAt: date("packagedAt"),
          pickupDeadline: date("pickupDeadline"),
          publicLocation: text("publicLocation"),
          pickupAddress: text("pickupAddress"),
          pickupInstructions: text("pickupInstructions") || null,
          latitude: listing?.latitude ?? null,
          longitude: listing?.longitude ?? null,
        };

        const result = (
          wasRetry
            ? createListingRequestSchema
            : createListingSchema
        ).safeParse(candidate);

        if (!result.success) {
          const next: Record<string, string> = {};

          for (const issue of result.error.issues) {
            const field = String(issue.path[0] ?? "form");
            next[field] ??= issue.message;
          }

          setErrors(next);
          setMessage("Please correct the highlighted information.");
          return;
        }

        if (listing) {
          const changes = Object.fromEntries(
            Object.entries(result.data).filter(([key, value]) => {
              const original = listing[key as keyof OwnedListing];
              return value !== original;
            }),
          );

          if (Object.keys(changes).length === 0) {
            setMessage("No changes to save.");
            return;
          }

          payload = editListingSchema.parse(changes);
        } else {
          payload = result.data;
        }
      }

      const serialized = JSON.stringify(payload);

      if (request.current) {
        if (Date.now() - request.current.createdAt >= 86400000) {
          setMessage("The retry window has expired. Verify the previous request before submitting again.");
          return;
        }

        if (request.current.payload !== serialized) {
          setMessage("A previous submission is unresolved. Retry the original information before changing it.");
          return;
        }
      }

      request.current ??= {
        key: createIdempotencyKey(),
        payload: serialized,
        createdAt: Date.now(),
      };

      busy.current = true;
      setPending(true);

      await onSubmit(payload, request.current.key);

      request.current = null;
    } catch (error) {
      const failure = normalizeApiError(error);

      if (!wasRetry && isDefinitiveRejection(failure)) {
        request.current = null;
      }

      setMessage(
        request.current
          ? `${failure.message} The previous submission may be unresolved. Retry the same information or verify the result before starting another request.`
          : failure.message,
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const textField = (
    name: string,
    label: string,
    value: string,
    maxLength: number,
    multiline = false,
    required = true,
  ) => (
    <label className="donor-form-label">
      {label}
      {required && " *"}
      {multiline ? (
        <textarea
          name={name}
          defaultValue={value}
          required={required}
          maxLength={maxLength}
          rows={3}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errorDescription(name)}
          className={control}
        />
      ) : (
        <input
          name={name}
          defaultValue={value}
          required={required}
          maxLength={maxLength}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errorDescription(name)}
          className={control}
        />
      )}
      {fieldError(name)}
    </label>
  );

  const dateField = (
    name: string,
    label: string,
    value: string | null,
    required = false,
  ) => (
    <label className="donor-form-label">
      {label}
      {required && " *"}
      <input
        type="datetime-local"
        name={name}
        defaultValue={toLocalDateTime(value)}
        required={required}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errorDescription(name)}
        className={control}
      />
      {fieldError(name)}
    </label>
  );

  return (
    <form onSubmit={(event) => void submit(event)} className="donor-listing-form">
      <fieldset disabled={pending} className="donor-form-sections">

        {restricted && (
          <Card className="donor-workflow-panel donor-form-restricted">
            <div className="donor-workflow-section-heading"><ShieldCheck size={24} aria-hidden="true" /><h2>Quantity-only editing</h2></div>
            <p className="mt-2 text-small text-content-secondary">
              This listing has reservations or completed collections.
              Only the total quantity can be changed.
            </p>
          </Card>
        )}

        {!restricted && (
          <Card className="donor-workflow-panel donor-form-panel">
            <div className="donor-workflow-section-heading"><Basket size={24} aria-hidden="true" /><h2>Food information</h2></div>

            {textField("title", "Food title", listing?.title ?? "", 150)}

            {textField("description", "Description",
              listing?.description ?? "", 5000, true)}

            <div className="donor-form-field-grid">
              <label className="donor-form-label">
                Category *
                <select name="categoryId" required
                  defaultValue={listing?.categoryId ?? ""}
                  aria-invalid={Boolean(errors.categoryId)}
                  aria-describedby={errorDescription("categoryId")}
                  className={control}>
                  <option value="">Select category</option>

                  {listing && !categories.some(
                    (category) => category.id === listing.categoryId,
                  ) && (
                    <option value={listing.categoryId}>
                      {listing.category.name}
                    </option>
                  )}

                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {fieldError("categoryId")}
              </label>

              <label className="donor-form-label">
                Dietary type *
                <select name="dietaryType"
                  defaultValue={listing?.dietaryType ?? "UNKNOWN"}
                  aria-invalid={Boolean(errors.dietaryType)}
                  aria-describedby={errorDescription("dietaryType")}
                  className={control}>
                  {Object.entries(dietaryLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                {fieldError("dietaryType")}
              </label>
            </div>
          </Card>
        )}

        <Card className="donor-workflow-panel donor-form-panel">
          <div className="donor-workflow-section-heading"><Package size={24} aria-hidden="true" /><h2>Food quantity</h2></div>
          <label className="donor-form-label">
            Total portions *
            <input name="totalQuantity" type="number"
              min={minimum} max={2147483647} step={1}
              required defaultValue={listing?.totalQuantity ?? ""}
              aria-invalid={Boolean(errors.totalQuantity)}
              aria-describedby={errorDescription("totalQuantity")}
              className={control} />
            {fieldError("totalQuantity")}
          </label>

          {listing && (
            <p className="text-small text-content-secondary">
              Reserved: {listing.reservedQuantity}.
              Collected: {listing.collectedQuantity}.
              Minimum total: {minimum}.
            </p>
          )}
        </Card>

        {!restricted && (
          <>
            <Card className="donor-workflow-panel donor-form-panel">
              <div className="donor-workflow-section-heading"><ShieldCheck size={24} aria-hidden="true" /><h2>Food safety information</h2></div>

              {textField("allergenInformation", "Allergen information",
                listing?.allergenInformation ?? "", 2000, true)}

              {textField("storageInformation", "Storage information",
                listing?.storageInformation ?? "", 2000, true)}

              {textField("handlingInstructions", "Handling instructions",
                listing?.handlingInstructions ?? "", 2000, true)}

              <div className="donor-form-field-grid">
                {dateField("preparedAt", "Prepared at",
                  listing?.preparedAt ?? null)}

                {dateField("packagedAt", "Packaged at",
                  listing?.packagedAt ?? null)}
              </div>

              <p className="donor-workflow-notice">
                Provide accurate information. Do not guess about allergens
                or food safety conditions.
              </p>
            </Card>

            <Card className="donor-workflow-panel donor-form-panel">
              <div className="donor-workflow-section-heading"><MapPin size={24} aria-hidden="true" /><h2>Pickup information</h2></div>

              {dateField("pickupDeadline", "Pickup deadline",
                listing?.pickupDeadline ?? null, true)}

              {textField("publicLocation", "Public location",
                listing?.publicLocation ?? "", 150)}

              <p className="donor-workflow-notice">
                Use a general area for public location. Keep the exact pickup address in the private field below.
              </p>

              {textField("pickupAddress", "Private pickup address",
                listing?.pickupAddress ?? "", 500)}

              {textField("pickupInstructions", "Pickup instructions",
                listing?.pickupInstructions ?? "", 2000, true, false)}
            </Card>
          </>
        )}
      </fieldset>

      {message && (
        <p role="alert" className="rounded-control border border-border p-3 text-small text-error">
          {message}
        </p>
      )}

      <div className="donor-form-submit">
        {!listing && (
          <p><Camera size={19} aria-hidden="true" /> You can add food photographs after publishing.</p>
        )}
        <Button type="submit" isLoading={pending} disabled={pending}>
          {listing ? "Save changes" : "Publish food"}
        </Button>
      </div>
    </form>
  );
}
