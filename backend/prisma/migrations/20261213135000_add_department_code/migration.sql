ALTER TABLE "Department" ADD COLUMN "code" VARCHAR(20);

CREATE UNIQUE INDEX "Department_code_key" ON "Department"("code");
