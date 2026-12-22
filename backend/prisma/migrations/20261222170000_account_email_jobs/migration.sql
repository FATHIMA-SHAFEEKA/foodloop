CREATE TABLE `account_email_jobs` (
    `id` CHAR(36) NOT NULL,

    `kind` ENUM(
        'EMAIL_VERIFICATION',
        'PASSWORD_RECOVERY',
        'PASSWORD_CHANGED'
    ) NOT NULL,

    `status` ENUM(
        'PENDING',
        'PROCESSING',
        'DELIVERED',
        'DISCARDED',
        'FAILED'
    ) NOT NULL DEFAULT 'PENDING',

    `user_id` CHAR(36) NULL,
    `recipient_email` VARCHAR(254) NULL,

    `account_token_id` CHAR(36) NULL,
    `payload_ciphertext` VARBINARY(2048) NULL,
    `payload_key_version` VARCHAR(32) NULL,

    `attempts` INTEGER UNSIGNED NOT NULL DEFAULT 0,

    `available_at` DATETIME(3) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(3),

    `expires_at` DATETIME(3) NOT NULL,

    `lease_token` CHAR(36) NULL,
    `lease_until` DATETIME(3) NULL,

    `created_at` DATETIME(3) NOT NULL
        DEFAULT CURRENT_TIMESTAMP(3),

    `completed_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`),

    INDEX `idx_email_jobs_available` (
        `status`,
        `available_at`
    ),

    INDEX `idx_email_jobs_lease` (
        `status`,
        `lease_until`
    ),

    INDEX `idx_email_jobs_expiry` (
        `expires_at`
    ),

    INDEX `idx_email_jobs_completed` (
        `completed_at`
    )
) DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
