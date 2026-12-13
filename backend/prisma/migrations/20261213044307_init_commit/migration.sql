-- CreateEnum
CREATE TYPE "Role" AS ENUM ('Student', 'Faculty', 'Admin');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('Active', 'Dropped');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('Draft', 'Submitted', 'Late', 'Graded');

-- CreateTable
CREATE TABLE "User" (
    "userId" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL,
    "name" VARCHAR(255),
    "status" VARCHAR(30) NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Department" (
    "departmentId" SERIAL NOT NULL,
    "departmentName" VARCHAR(150) NOT NULL,
    "description" TEXT,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("departmentId")
);

-- CreateTable
CREATE TABLE "Student" (
    "studentId" SERIAL NOT NULL,
    "userId" INTEGER,
    "departmentId" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "studentNumber" VARCHAR(50),

    CONSTRAINT "Student_pkey" PRIMARY KEY ("studentId")
);

-- CreateTable
CREATE TABLE "Faculty" (
    "facultyId" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,

    CONSTRAINT "Faculty_pkey" PRIMARY KEY ("facultyId")
);

-- CreateTable
CREATE TABLE "Course" (
    "courseId" SERIAL NOT NULL,
    "facultyId" INTEGER NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "semester" VARCHAR(50),
    "section" VARCHAR(50),
    "credits" INTEGER NOT NULL DEFAULT 3,
    "schedule" VARCHAR(255),
    "enrollmentCode" VARCHAR(80),
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "icon" VARCHAR(80),
    "theme" VARCHAR(50),
    "progress" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Course_pkey" PRIMARY KEY ("courseId")
);

-- CreateTable
CREATE TABLE "Enrollment" (
    "enrollmentId" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "courseId" INTEGER NOT NULL,
    "enrolledAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "EnrollmentStatus" NOT NULL,

    CONSTRAINT "Enrollment_pkey" PRIMARY KEY ("enrollmentId")
);

-- CreateTable
CREATE TABLE "CourseOutcome" (
    "courseOutcomeId" SERIAL NOT NULL,
    "courseId" INTEGER NOT NULL,
    "coCode" VARCHAR(10) NOT NULL,
    "description" TEXT NOT NULL,
    "requiredAttainmentPercentage" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "CourseOutcome_pkey" PRIMARY KEY ("courseOutcomeId")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "assignmentId" SERIAL NOT NULL,
    "courseId" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "dueDate" TIMESTAMP(6) NOT NULL,
    "courseWeightPercentage" DECIMAL(5,2) NOT NULL,
    "maxPoints" DECIMAL(7,2),
    "status" VARCHAR(30) NOT NULL DEFAULT 'published',
    "instructions" JSONB,
    "attachments" JSONB,
    "rubric" JSONB,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("assignmentId")
);

-- CreateTable
CREATE TABLE "AssignmentFile" (
    "assignmentFileId" SERIAL NOT NULL,
    "assignmentId" INTEGER NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "filePath" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssignmentFile_pkey" PRIMARY KEY ("assignmentFileId")
);

-- CreateTable
CREATE TABLE "Submission" (
    "submissionId" SERIAL NOT NULL,
    "assignmentId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "fileName" VARCHAR(255) NOT NULL,
    "filePath" TEXT,
    "fileSize" VARCHAR(50),
    "pages" INTEGER,
    "note" TEXT,
    "draftScore" DECIMAL(7,2),
    "draftRubricScores" JSONB,
    "draftFeedback" TEXT,
    "submittedAt" TIMESTAMP(6),
    "status" "SubmissionStatus" NOT NULL,

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("submissionId")
);

-- CreateTable
CREATE TABLE "RubricFeedback" (
    "id" VARCHAR(255) NOT NULL,
    "submissionId" INTEGER NOT NULL,
    "facultyId" VARCHAR(255),
    "comment" TEXT NOT NULL,
    "source" VARCHAR(50),
    "revise" JSONB,
    "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RubricFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubmissionRubricScore" (
    "id" VARCHAR(255) NOT NULL,
    "submissionId" INTEGER NOT NULL,
    "criterion" VARCHAR(255) NOT NULL,
    "score" DECIMAL(7,2) NOT NULL,
    "maxScore" DECIMAL(7,2) NOT NULL,
    "criterionId" VARCHAR(255),
    "courseOutcome" VARCHAR(255),

    CONSTRAINT "SubmissionRubricScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSettings" (
    "id" VARCHAR(255) NOT NULL,
    "userId" INTEGER NOT NULL,
    "profile" JSONB NOT NULL,
    "workspace" JSONB NOT NULL,
    "appearance" JSONB NOT NULL,
    "notifications" JSONB NOT NULL,
    "account" JSONB NOT NULL,

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSession" (
    "id" VARCHAR(255) NOT NULL,
    "userId" INTEGER NOT NULL,
    "device" VARCHAR(255) NOT NULL,
    "location" VARCHAR(255),
    "current" BOOLEAN NOT NULL DEFAULT false,
    "lastActive" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityTransaction" (
    "id" VARCHAR(255) NOT NULL,
    "time" TIMESTAMP(6) NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "actor" VARCHAR(255) NOT NULL,
    "actorRole" VARCHAR(50) NOT NULL,
    "actorEmail" VARCHAR(255) NOT NULL,
    "userId" VARCHAR(255),
    "description" TEXT NOT NULL,
    "activityCount" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(50) NOT NULL,
    "course" VARCHAR(255),
    "route" VARCHAR(255),
    "location" VARCHAR(255),
    "device" VARCHAR(255),
    "ip" VARCHAR(80),
    "timeline" JSONB NOT NULL,

    CONSTRAINT "ActivityTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" VARCHAR(255) NOT NULL,
    "user_id" VARCHAR(255),
    "username" VARCHAR(255) NOT NULL,
    "user_role" VARCHAR(50) NOT NULL,
    "activity_type" VARCHAR(80) NOT NULL,
    "module" VARCHAR(100) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "description" TEXT NOT NULL,
    "reference_id" VARCHAR(255),
    "timestamp" TIMESTAMP(6) NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMP(6),

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" VARCHAR(255) NOT NULL,
    "event_id" VARCHAR(255) NOT NULL,
    "actor_id" VARCHAR(255),
    "actor_username" VARCHAR(255) NOT NULL,
    "actor_role" VARCHAR(50) NOT NULL,
    "event_category" VARCHAR(100) NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "target_type" VARCHAR(100) NOT NULL,
    "target_id" VARCHAR(255),
    "old_values" JSONB,
    "new_values" JSONB,
    "status" VARCHAR(30) NOT NULL,
    "ip_address" VARCHAR(80),
    "correlation_id" VARCHAR(255),
    "timestamp" TIMESTAMP(6) NOT NULL,
    "previous_hash" VARCHAR(128),
    "integrity_hash" VARCHAR(128),

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RubricCategory" (
    "categoryId" SERIAL NOT NULL,
    "assignmentId" INTEGER NOT NULL,
    "categoryName" VARCHAR(100) NOT NULL,

    CONSTRAINT "RubricCategory_pkey" PRIMARY KEY ("categoryId")
);

-- CreateTable
CREATE TABLE "Rubric" (
    "rubricId" SERIAL NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "courseOutcomeId" INTEGER NOT NULL,
    "criterionName" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "maxPoints" DECIMAL(5,2) NOT NULL,
    "weightPercentage" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "Rubric_pkey" PRIMARY KEY ("rubricId")
);

-- CreateTable
CREATE TABLE "RubricPerformanceLevel" (
    "performanceLevelId" SERIAL NOT NULL,
    "courseId" INTEGER NOT NULL,
    "levelName" VARCHAR(50) NOT NULL,
    "minimumPercentage" DECIMAL(5,2) NOT NULL,
    "maximumPercentage" DECIMAL(5,2) NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "RubricPerformanceLevel_pkey" PRIMARY KEY ("performanceLevelId")
);

-- CreateTable
CREATE TABLE "Grading" (
    "gradeId" SERIAL NOT NULL,
    "submissionId" INTEGER NOT NULL,
    "facultyId" INTEGER NOT NULL,
    "score" DECIMAL(5,2) NOT NULL,
    "remarks" TEXT,
    "feedback" TEXT,
    "gradedAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Grading_pkey" PRIMARY KEY ("gradeId")
);

-- CreateTable
CREATE TABLE "RubricScore" (
    "rubricScoreId" SERIAL NOT NULL,
    "gradeId" INTEGER NOT NULL,
    "rubricId" INTEGER NOT NULL,
    "performanceLevelId" INTEGER NOT NULL,
    "pointsAwarded" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "RubricScore_pkey" PRIMARY KEY ("rubricScoreId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Department_departmentName_key" ON "Department"("departmentName");

-- CreateIndex

-- CreateIndex
CREATE UNIQUE INDEX "Student_userId_key" ON "Student"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Student_studentNumber_key" ON "Student"("studentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Faculty_userId_key" ON "Faculty"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Course_code_key" ON "Course"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Course_enrollmentCode_key" ON "Course"("enrollmentCode");

-- CreateIndex
CREATE UNIQUE INDEX "Enrollment_studentId_courseId_key" ON "Enrollment"("studentId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseOutcome_courseId_coCode_key" ON "CourseOutcome"("courseId", "coCode");

-- CreateIndex
CREATE UNIQUE INDEX "Submission_assignmentId_studentId_key" ON "Submission"("assignmentId", "studentId");

-- CreateIndex
CREATE INDEX "RubricFeedback_submissionId_idx" ON "RubricFeedback"("submissionId");

-- CreateIndex
CREATE INDEX "SubmissionRubricScore_submissionId_idx" ON "SubmissionRubricScore"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");

-- CreateIndex
CREATE INDEX "UserSession_userId_idx" ON "UserSession"("userId");

-- CreateIndex
CREATE INDEX "ActivityLog_timestamp_idx" ON "ActivityLog"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "AuditLog_event_id_key" ON "AuditLog"("event_id");

-- CreateIndex
CREATE INDEX "AuditLog_timestamp_idx" ON "AuditLog"("timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "RubricPerformanceLevel_courseId_levelName_key" ON "RubricPerformanceLevel"("courseId", "levelName");

-- CreateIndex
CREATE UNIQUE INDEX "Grading_submissionId_key" ON "Grading"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "RubricScore_gradeId_rubricId_key" ON "RubricScore"("gradeId", "rubricId");

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("departmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Faculty" ADD CONSTRAINT "Faculty_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Faculty" ADD CONSTRAINT "Faculty_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("departmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty"("facultyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("studentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("courseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseOutcome" ADD CONSTRAINT "CourseOutcome_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("courseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("courseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentFile" ADD CONSTRAINT "AssignmentFile_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("assignmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("assignmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("studentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricFeedback" ADD CONSTRAINT "RubricFeedback_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("submissionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubmissionRubricScore" ADD CONSTRAINT "SubmissionRubricScore_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("submissionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricCategory" ADD CONSTRAINT "RubricCategory_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("assignmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rubric" ADD CONSTRAINT "Rubric_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RubricCategory"("categoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rubric" ADD CONSTRAINT "Rubric_courseOutcomeId_fkey" FOREIGN KEY ("courseOutcomeId") REFERENCES "CourseOutcome"("courseOutcomeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricPerformanceLevel" ADD CONSTRAINT "RubricPerformanceLevel_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("courseId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grading" ADD CONSTRAINT "Grading_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission"("submissionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grading" ADD CONSTRAINT "Grading_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "Faculty"("facultyId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricScore" ADD CONSTRAINT "RubricScore_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grading"("gradeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricScore" ADD CONSTRAINT "RubricScore_rubricId_fkey" FOREIGN KEY ("rubricId") REFERENCES "Rubric"("rubricId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RubricScore" ADD CONSTRAINT "RubricScore_performanceLevelId_fkey" FOREIGN KEY ("performanceLevelId") REFERENCES "RubricPerformanceLevel"("performanceLevelId") ON DELETE RESTRICT ON UPDATE CASCADE;
