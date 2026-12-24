import {
  useEffect,
  useRef,
  useState,
} from "react";
import { Camera } from "@phosphor-icons/react";
import { useAuth } from "../auth/hooks/useAuth";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { normalizeApiError } from "../../services/api-error";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGES,
  IMAGE_TYPES,
} from "./image.service";
import {
  useListingImages,
  useUploadListingImage,
  useRemoveListingImage,
} from "./useListingImages";
import { ListingImage } from "./ListingImage";

export function ListingImageManager({
  listingId,
  editable,
}: {
  listingId: string;
  editable: boolean;
}) {
  const { state } = useAuth();
  const userId = state.user?.id ?? "";

  const query = useListingImages(userId, listingId);
  const upload = useUploadListingImage(userId, listingId);
  const remove = useRemoveListingImage(userId, listingId);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [altText, setAltText] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  const busy = upload.isPending || remove.isPending;
  const images = query.data ?? [];
  const canUpload =
    editable &&
    !query.isPending &&
    !query.isError &&
    images.length < MAX_IMAGES;

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(file);

    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(selected: File | undefined) {
    setError("");
    setMessage("");
    setFile(null);

    if (!selected) return;

    if (!IMAGE_TYPES.includes(selected.type)) {
      setError("Select a JPEG, PNG or WebP image.");
      return;
    }

    if (
      selected.size === 0 ||
      selected.size > MAX_IMAGE_BYTES
    ) {
      setError("The image must be between 1 byte and 5 MiB.");
      return;
    }

    setFile(selected);
  }

  async function submitUpload() {
    if (!file || !canUpload || busyRef.current) return;

    busyRef.current = true;
    setError("");
    setMessage("");

    try {
      await upload.mutateAsync({ file, altText });

      setFile(null);
      setAltText("");

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      setMessage("Photograph uploaded successfully.");
    } catch (failure) {
      setError(
        `${normalizeApiError(failure).message} Refresh the gallery before retrying to avoid duplicate uploads.`,
      );
    } finally {
      busyRef.current = false;
    }
  }

  async function submitRemoval(imageId: string) {
    if (!editable || busyRef.current) return;

    busyRef.current = true;
    setError("");
    setMessage("");

    try {
      await remove.mutateAsync(imageId);
      setConfirmId(null);
      setMessage("Photograph removed.");
    } catch (failure) {
      setError(normalizeApiError(failure).message);
    } finally {
      busyRef.current = false;
    }
  }

  return (
    <Card className="donor-workflow-panel space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="donor-workflow-section-heading">
          <Camera size={24} aria-hidden="true" />
          <h2>Food photographs</h2>
        </div>

        <span className="text-small text-content-secondary">
          {images.length} of {MAX_IMAGES} images
        </span>
      </div>

      <p className="text-small text-content-secondary">
        Add clear photographs of the food. Avoid including
        faces, addresses or personal information.
        The first photograph is used as the cover.
      </p>

      {query.isPending && (
        <p role="status">Loading photographs...</p>
      )}

      {query.isError && (
        <div className="space-y-2">
          <p role="alert">
            Unable to load photographs.
          </p>
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Refresh gallery
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-small text-error">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-small text-brand">
          {message}
        </p>
      )}

      {!query.isPending && !query.isError && images.length === 0 && (
        <div className="donor-photo-empty">
          <Camera size={28} aria-hidden="true" />
          <p>No food photographs yet.</p>
        </div>
      )}

      <div className="donor-photo-grid">
        {images.map((image, index) => (
          <div key={image.id} className="space-y-2">
            <ListingImage
              listingId={listingId}
              image={image}
            />

            <p className="text-small font-medium">
              {index === 0
                ? "Cover photograph"
                : `Photograph ${index + 1}`}
            </p>

            {editable && (
              confirmId === image.id ? (
                <div className="space-y-2">
                  <p className="text-small">
                    Remove this photograph?
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() =>
                        void submitRemoval(image.id)
                      }
                    >
                      Confirm
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setConfirmId(null)}
                    >
                      Keep
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirmId(image.id)}
                >
                  Remove photograph {index + 1}
                </Button>
              )
            )}
          </div>
        ))}
      </div>

      {!editable && (
        <p className="text-small text-content-secondary">
          Photographs cannot be changed for this listing.
        </p>
      )}

      {canUpload && (
        <form
          className="donor-photo-upload space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submitUpload();
          }}
        >
          <label className="block text-small font-medium">
            Select food photograph

            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) =>
                selectFile(event.target.files?.[0])
              }
              className="donor-photo-file mt-2 block w-full text-small"
            />
          </label>

          <p className="text-caption text-content-secondary">
            JPEG, PNG or WebP. Maximum 5 MiB.
          </p>

          {preview && (
            <img
              src={preview}
              alt="Selected photograph preview"
              className="max-h-64 rounded-card object-contain"
            />
          )}

          <label className="block text-small font-medium">
            Alternative text

            <input
              type="text"
              value={altText}
              maxLength={255}
              disabled={busy}
              onChange={(event) =>
                setAltText(event.target.value)
              }
              placeholder="Describe the food shown"
              className="donor-workflow-control mt-1"
            />
          </label>

          <Button
            type="submit"
            disabled={!file || busy}
            isLoading={upload.isPending}
          >
            Upload photograph
          </Button>
        </form>
      )}

      {editable && images.length >= MAX_IMAGES && (
        <p className="text-small text-content-secondary">
          Maximum five photographs reached.
        </p>
      )}
    </Card>
  );
}
