const KEY_PATTERN = /^[a-fA-F0-9]{64}$/;

export function validatePickupConfiguration(
  input: NodeJS.ProcessEnv,
): void {
  const encryptionKey = input.PICKUP_ENCRYPTION_KEY;
  const digestKey = input.PICKUP_DIGEST_KEY;

  const invalidFields: string[] = [];

  if (!encryptionKey || !KEY_PATTERN.test(encryptionKey)) {
    invalidFields.push("PICKUP_ENCRYPTION_KEY");
  }

  if (!digestKey || !KEY_PATTERN.test(digestKey)) {
    invalidFields.push("PICKUP_DIGEST_KEY");
  }

  if (invalidFields.length > 0) {
    throw new Error(
      `Invalid pickup configuration: ${invalidFields.join(", ")}`,
    );
  }

  if (
    encryptionKey!.toLowerCase() ===
    digestKey!.toLowerCase()
  ) {
    throw new Error(
      "Pickup encryption and digest keys must be different.",
    );
  }
}
