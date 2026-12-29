-- AlterTable
ALTER TABLE `users` ADD COLUMN `passwordResetTokenExpires` DATETIME(3) NULL,
    ADD COLUMN `passwordResetTokenHash` VARCHAR(191) NULL;
