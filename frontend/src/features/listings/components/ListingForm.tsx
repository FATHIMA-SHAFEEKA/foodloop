import { isDefinitiveRejection } from "../utils/mutation-recovery";
import { useRef, useState } from "react";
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

const control =
  "mt-1 w-full rounded-control border border-border-strong bg-background px-3 py-3 text-small";

export function ListingForm({ categories, listing, onSubmit }: Props) {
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
      <p role="alert" className="mt-1 text-small text-error">
        {errors[name]}
      </p>
    ) : null;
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
    <label className="block text-small font-medium">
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
          className={control}
        />
      ) : (
        <input
          name={name}
          defaultValue={value}
          required={required}
          maxLength={maxLength}
          aria-invalid={Boolean(errors[name])}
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
    <label className="block text-small font-medium">
      {label}
      {required && " *"}
      <input
        type="datetime-local"
        name={name}
        defaultValue={toLocalDateTime(value)}
        required={required}
        aria-invalid={Boolean(errors[name])}
        className={control}
      />
      {fieldError(name)}
    </label>
  );

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-6">
      <fieldset disabled={pending} className="min-w-0 space-y-6">

        {restricted && (
          <Card>
            <p className="font-semibold">Quantity-only editing</p>
            <p className="mt-2 text-small text-content-secondary">
              This listing has reservations or completed collections.
              Only the total quantity can be changed.
            </p>
          </Card>
        )}

        {!restricted && (
          <Card className="space-y-4">
            <h2 className="text-heading-2">Food information</h2>

            {textField("title", "Food title", listing?.title ?? "", 150)}

            {textField("description", "Description",
              listing?.description ?? "", 5000, true)}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-small font-medium">
                Category *
                <select name="categoryId" required
                  defaultValue={listing?.categoryId ?? ""}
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

              <label className="block text-small font-medium">
                Dietary type *
                <select name="dietaryType"
                  defaultValue={listing?.dietaryType ?? "UNKNOWN"}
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

        <Card className="space-y-4">
          <h2 className="text-heading-2">Food quantity</h2>
          <label className="block text-small font-medium">
            Total portions *
            <input name="totalQuantity" type="number"
              min={minimum} max={2147483647} step={1}
              required defaultValue={listing?.totalQuantity ?? ""}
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
            <Card className="space-y-4">
              <h2 className="text-heading-2">Food safety information</h2>

              {textField("allergenInformation", "Allergen information",
                listing?.allergenInformation ?? "", 2000, true)}

              {textField("storageInformation", "Storage information",
                listing?.storageInformation ?? "", 2000, true)}

              {textField("handlingInstructions", "Handling instructions",
                listing?.handlingInstructions ?? "", 2000, true)}

              <div className="grid gap-4 sm:grid-cols-2">
                {dateField("preparedAt", "Prepared at",
                  listing?.preparedAt ?? null)}

                {dateField("packagedAt", "Packaged at",
                  listing?.packagedAt ?? null)}
              </div>

              <p className="text-small text-content-secondary">
                Provide accurate information. Do not guess about allergens
                or food safety conditions.
              </p>
            </Card>

            <Card className="space-y-4">
              <h2 className="text-heading-2">Pickup information</h2>

              {dateField("pickupDeadline", "Pickup deadline",
                listing?.pickupDeadline ?? null, true)}

              {textField("publicLocation", "Public location",
                listing?.publicLocation ?? "", 150)}

              <p className="text-caption text-content-secondary">
                Use a general area, not a private street address.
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

      <div className="flex justify-end">
        <Button type="submit" isLoading={pending} disabled={pending}>
          {listing ? "Save changes" : "Publish food"}
        </Button>
      </div>
    </form>
  );
}
