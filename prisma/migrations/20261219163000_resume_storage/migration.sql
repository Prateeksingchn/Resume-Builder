-- Resume storage goes live: resumes.title becomes resumes.name, saves get a revision counter
-- for conflict detection, and each user can point at their active (last-opened) resume.

-- RENAME rather than Prisma's DROP + ADD, so no stored names could ever be lost.
ALTER TABLE "resumes" RENAME COLUMN "title" TO "name";

-- AlterTable
ALTER TABLE "resumes" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "users" ADD COLUMN "active_resume_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_active_resume_id_key" ON "users"("active_resume_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_active_resume_id_fkey" FOREIGN KEY ("active_resume_id") REFERENCES "resumes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
