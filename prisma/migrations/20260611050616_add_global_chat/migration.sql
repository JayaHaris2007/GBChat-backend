-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "isGlobal" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "name" TEXT;
