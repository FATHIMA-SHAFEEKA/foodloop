-- CreateTable
CREATE TABLE `users` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('DONOR', 'RECEIVER') NOT NULL,
    `account_status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `email_verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `uq_users_email`(`email`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_profiles` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `display_name` VARCHAR(120) NOT NULL,
    `phone` VARCHAR(32) NULL,
    `organization_name` VARCHAR(150) NULL,
    `organization_type` VARCHAR(80) NULL,
    `preferred_location` VARCHAR(150) NULL,
    `profile_image_url` VARCHAR(2048) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `uq_profiles_user`(`user_id`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_used_at` DATETIME(3) NULL,

    UNIQUE INDEX `uq_sessions_token`(`token_hash`),
    INDEX `idx_sessions_user`(`user_id`, `revoked_at`, `expires_at`),
    INDEX `idx_sessions_expiry`(`expires_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `uq_categories_slug`(`slug`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `food_listings` (
    `id` CHAR(36) NOT NULL,
    `donor_id` CHAR(36) NOT NULL,
    `category_id` CHAR(36) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `description` TEXT NOT NULL,
    `dietary_type` ENUM('VEGETARIAN', 'NON_VEGETARIAN', 'VEGAN', 'OTHER', 'UNKNOWN') NOT NULL,
    `allergen_information` TEXT NOT NULL,
    `storage_information` TEXT NOT NULL,
    `handling_instructions` TEXT NOT NULL,
    `total_quantity` INTEGER UNSIGNED NOT NULL,
    `available_quantity` INTEGER UNSIGNED NOT NULL,
    `reserved_quantity` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `collected_quantity` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `unavailable_quantity` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `prepared_at` DATETIME(3) NULL,
    `packaged_at` DATETIME(3) NULL,
    `pickup_deadline` DATETIME(3) NOT NULL,
    `public_location` VARCHAR(150) NOT NULL,
    `pickup_address` VARCHAR(500) NOT NULL,
    `pickup_instructions` TEXT NULL,
    `latitude` DECIMAL(9, 6) NULL,
    `longitude` DECIMAL(9, 6) NULL,
    `status` ENUM('ACTIVE', 'COMPLETED', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `cancelled_at` DATETIME(3) NULL,
    `expired_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_listings_discovery`(`status`, `pickup_deadline`),
    INDEX `idx_listings_category`(`category_id`, `status`, `pickup_deadline`),
    INDEX `idx_listings_donor`(`donor_id`, `created_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `food_listing_images` (
    `id` CHAR(36) NOT NULL,
    `listing_id` CHAR(36) NOT NULL,
    `image_url` VARCHAR(2048) NOT NULL,
    `storage_key` VARCHAR(512) NULL,
    `alt_text` VARCHAR(255) NULL,
    `sort_order` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_images_listing`(`listing_id`, `sort_order`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `claims` (
    `id` CHAR(36) NOT NULL,
    `listing_id` CHAR(36) NOT NULL,
    `receiver_id` CHAR(36) NOT NULL,
    `quantity` INTEGER UNSIGNED NOT NULL,
    `status` ENUM('RESERVED', 'COLLECTED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'RESERVED',
    `acknowledged_at` DATETIME(3) NOT NULL,
    `reserved_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cancelled_at` DATETIME(3) NULL,
    `expired_at` DATETIME(3) NULL,
    `collected_at` DATETIME(3) NULL,
    `updated_at` DATETIME(3) NOT NULL,
    `active_marker` TINYINT GENERATED ALWAYS AS (
        CASE
            WHEN `status` = 'RESERVED' THEN 1
            ELSE NULL
        END
    ) STORED,

    INDEX `idx_claims_receiver`(`receiver_id`, `reserved_at`),
    INDEX `idx_claims_listing`(`listing_id`, `status`),
    UNIQUE INDEX `uq_active_claim`(`listing_id`, `receiver_id`, `active_marker`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pickup_verifications` (
    `id` CHAR(36) NOT NULL,
    `claim_id` CHAR(36) NOT NULL,
    `code_hash` CHAR(64) NOT NULL,
    `code_ciphertext` VARBINARY(512) NULL,
    `key_version` VARCHAR(32) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `verified_at` DATETIME(3) NULL,
    `verified_by` CHAR(36) NULL,
    `verified_session_id` CHAR(36) NULL,
    `verification_expires_at` DATETIME(3) NULL,
    `consumed_at` DATETIME(3) NULL,
    `invalidated_at` DATETIME(3) NULL,
    `failed_attempts` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `uq_pickup_claim`(`claim_id`),
    INDEX `idx_pickup_expiry`(`expires_at`),
    INDEX `idx_pickup_verifier`(`verified_by`),
    INDEX `idx_pickup_session`(`verified_session_id`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `collections` (
    `id` CHAR(36) NOT NULL,
    `claim_id` CHAR(36) NOT NULL,
    `confirmed_by` CHAR(36) NOT NULL,
    `quantity` INTEGER UNSIGNED NOT NULL,
    `collected_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uq_collections_claim`(`claim_id`),
    INDEX `idx_collections_donor`(`confirmed_by`, `collected_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `idempotency_keys` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `request_key` VARCHAR(128) NOT NULL,
    `operation` VARCHAR(80) NOT NULL,
    `request_hash` CHAR(64) NOT NULL,
    `result_reference` CHAR(36) NULL,
    `response_status` SMALLINT UNSIGNED NULL,
    `response_body` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,

    INDEX `idx_idempotency_expiry`(`expires_at`),
    UNIQUE INDEX `uq_idempotency_request`(`user_id`, `operation`, `request_key`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` CHAR(36) NOT NULL,
    `actor_id` CHAR(36) NULL,
    `action` VARCHAR(80) NOT NULL,
    `entity_type` VARCHAR(50) NOT NULL,
    `entity_id` CHAR(36) NULL,
    `metadata` JSON NULL,
    `request_id` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_audit_entity`(`entity_type`, `entity_id`, `created_at`),
    INDEX `idx_audit_actor`(`actor_id`, `created_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `type` ENUM('CLAIM_CREATED', 'CLAIM_CONFIRMED', 'CLAIM_CANCELLED', 'LISTING_CANCELLED', 'COLLECTION_CONFIRMED', 'PICKUP_REMINDER', 'CLAIM_EXPIRED') NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `message` TEXT NOT NULL,
    `entity_type` VARCHAR(50) NULL,
    `entity_id` CHAR(36) NULL,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_notifications_user`(`user_id`, `created_at`),
    INDEX `idx_notifications_unread`(`user_id`, `read_at`, `created_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `account_tokens` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `purpose` ENUM('EMAIL_VERIFICATION', 'PASSWORD_RESET') NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `consumed_at` DATETIME(3) NULL,
    `invalidated_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uq_account_token`(`token_hash`),
    INDEX `idx_account_tokens_user`(`user_id`, `purpose`, `expires_at`),
    INDEX `idx_account_tokens_expiry`(`expires_at`),
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_profiles` ADD CONSTRAINT `user_profiles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `food_listings` ADD CONSTRAINT `food_listings_donor_id_fkey` FOREIGN KEY (`donor_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `food_listings` ADD CONSTRAINT `food_listings_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `food_listing_images` ADD CONSTRAINT `food_listing_images_listing_id_fkey` FOREIGN KEY (`listing_id`) REFERENCES `food_listings`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `claims` ADD CONSTRAINT `claims_listing_id_fkey` FOREIGN KEY (`listing_id`) REFERENCES `food_listings`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `claims` ADD CONSTRAINT `claims_receiver_id_fkey` FOREIGN KEY (`receiver_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `pickup_verifications` ADD CONSTRAINT `pickup_verifications_claim_id_fkey` FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `pickup_verifications` ADD CONSTRAINT `pickup_verifications_verified_by_fkey` FOREIGN KEY (`verified_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `pickup_verifications` ADD CONSTRAINT `pickup_verifications_verified_session_id_fkey` FOREIGN KEY (`verified_session_id`) REFERENCES `sessions`(`id`) ON DELETE SET NULL ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `collections` ADD CONSTRAINT `collections_claim_id_fkey` FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `collections` ADD CONSTRAINT `collections_confirmed_by_fkey` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `idempotency_keys` ADD CONSTRAINT `idempotency_keys_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `account_tokens` ADD CONSTRAINT `account_tokens_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE RESTRICT;

-- ============================================================
-- FoodLoop custom database integrity constraints
-- Related issues: TECH-003 and TECH-007
-- ============================================================

-- 01. Positive listing quantity
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_positive_quantity`
CHECK (`total_quantity` > 0);

-- 02. Inventory balance
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_inventory_balance`
CHECK (
    `total_quantity` =
        `available_quantity` +
        `reserved_quantity` +
        `collected_quantity` +
        `unavailable_quantity`
);

-- 03. Terminal listing inventory
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_terminal_inventory`
CHECK (
    `status` = 'ACTIVE'
    OR (
        `available_quantity` = 0
        AND `reserved_quantity` = 0
    )
);

-- 04. Completed listing consistency
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_completed_inventory`
CHECK (
    `status` <> 'COMPLETED'
    OR (
        `collected_quantity` = `total_quantity`
        AND `unavailable_quantity` = 0
    )
);

-- 05. Active listing consistency
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_active_inventory`
CHECK (
    `status` <> 'ACTIVE'
    OR (
        `unavailable_quantity` = 0
        AND `collected_quantity` < `total_quantity`
    )
);

-- 06. Positive claim quantity
ALTER TABLE `claims`
ADD CONSTRAINT `chk_claim_positive_quantity`
CHECK (`quantity` > 0);

-- 07. Positive collection quantity
ALTER TABLE `collections`
ADD CONSTRAINT `chk_collection_positive_quantity`
CHECK (`quantity` > 0);

-- 08. Coordinate consistency
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_coordinates`
CHECK (
    (
        `latitude` IS NULL
        AND `longitude` IS NULL
    )
    OR (
        `latitude` IS NOT NULL
        AND `longitude` IS NOT NULL
        AND `latitude` BETWEEN -90 AND 90
        AND `longitude` BETWEEN -180 AND 180
    )
);

-- 09. Pickup deadline consistency
ALTER TABLE `food_listings`
ADD CONSTRAINT `chk_listing_pickup_deadline`
CHECK (`pickup_deadline` > `created_at`);
