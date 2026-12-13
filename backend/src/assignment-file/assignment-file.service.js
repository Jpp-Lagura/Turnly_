var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
import { Injectable, NotFoundException, ForbiddenException, BadRequestException, } from '@nestjs/common';
import { existsSync } from 'fs';
import { unlink } from 'fs/promises';
import path from 'path';
let AssignmentFileService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AssignmentFileService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AssignmentFileService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Get Faculty ID using authenticated User ID
        async getFacultyId(userId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
                select: { facultyId: true },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            return faculty.facultyId;
        }
        // Get Student ID using authenticated User ID
        async getStudentId(userId) {
            const student = await this.prisma.student.findUnique({
                where: { userId },
                select: { studentId: true },
            });
            if (!student) {
                throw new NotFoundException('Student profile not found.');
            }
            return student.studentId;
        }
        // Find an assignment and its course
        async findAssignment(assignmentId) {
            const assignment = await this.prisma.assignment.findUnique({
                where: { assignmentId },
                include: {
                    course: true,
                },
            });
            if (!assignment) {
                throw new NotFoundException('Assignment not found.');
            }
            return assignment;
        }
        // Check if Faculty owns the assignment's course
        async checkFacultyOwnership(userId, assignmentId) {
            const facultyId = await this.getFacultyId(userId);
            const assignment = await this.findAssignment(assignmentId);
            if (assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to manage files for this assignment.');
            }
            return assignment;
        }
        // Check if Student is actively enrolled in the course
        async checkStudentAccess(userId, assignmentId) {
            const studentId = await this.getStudentId(userId);
            const assignment = await this.findAssignment(assignmentId);
            const enrollment = await this.prisma.enrollment.findFirst({
                where: {
                    studentId,
                    courseId: assignment.courseId,
                    status: 'Active',
                },
            });
            if (!enrollment) {
                throw new ForbiddenException('You must be actively enrolled in this course to access assignment files.');
            }
            return assignment;
        }
        // Remove an uploaded file if the database operation fails
        async cleanupUploadedFile(filePath) {
            if (existsSync(filePath)) {
                await unlink(filePath);
            }
        }
        // FACULTY: Upload a file to their own assignment
        async upload(userId, assignmentId, file) {
            if (!file) {
                throw new BadRequestException('Please select a file to upload.');
            }
            try {
                await this.checkFacultyOwnership(userId, assignmentId);
                const savedFilePath = path
                    .join('uploads', 'assignments', file.filename)
                    .replace(/\\/g, '/');
                return await this.prisma.assignmentFile.create({
                    data: {
                        assignmentId,
                        fileName: file.originalname,
                        filePath: savedFilePath,
                    },
                });
            }
            catch (error) {
                await this.cleanupUploadedFile(file.path);
                throw error;
            }
        }
        // FACULTY: View files of their own assignment
        async findAllForFaculty(userId, assignmentId) {
            await this.checkFacultyOwnership(userId, assignmentId);
            return this.prisma.assignmentFile.findMany({
                where: { assignmentId },
                orderBy: { uploadedAt: 'desc' },
            });
        }
        // STUDENT: View files if actively enrolled
        async findAllForStudent(userId, assignmentId) {
            await this.checkStudentAccess(userId, assignmentId);
            return this.prisma.assignmentFile.findMany({
                where: { assignmentId },
                orderBy: { uploadedAt: 'desc' },
            });
        }
        // Find one file and check Faculty ownership
        async downloadForFaculty(userId, id) {
            const facultyId = await this.getFacultyId(userId);
            const assignmentFile = await this.prisma.assignmentFile.findUnique({
                where: { assignmentFileId: id },
                include: {
                    assignment: {
                        include: {
                            course: true,
                        },
                    },
                },
            });
            if (!assignmentFile) {
                throw new NotFoundException('Assignment file not found.');
            }
            if (assignmentFile.assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to download this assignment file.');
            }
            return this.getDownloadDetails(assignmentFile);
        }
        // Find one file and check Student enrollment
        async downloadForStudent(userId, id) {
            const studentId = await this.getStudentId(userId);
            const assignmentFile = await this.prisma.assignmentFile.findUnique({
                where: { assignmentFileId: id },
                include: {
                    assignment: {
                        include: {
                            course: true,
                        },
                    },
                },
            });
            if (!assignmentFile) {
                throw new NotFoundException('Assignment file not found.');
            }
            const enrollment = await this.prisma.enrollment.findFirst({
                where: {
                    studentId,
                    courseId: assignmentFile.assignment.courseId,
                    status: 'Active',
                },
            });
            if (!enrollment) {
                throw new ForbiddenException('You must be actively enrolled in this course to download this file.');
            }
            return this.getDownloadDetails(assignmentFile);
        }
        // Check whether the physical file exists
        getDownloadDetails(assignmentFile) {
            const absolutePath = path.resolve(process.cwd(), assignmentFile.filePath);
            const uploadDirectory = path.resolve(process.cwd(), 'uploads', 'assignments');
            if (!absolutePath.startsWith(uploadDirectory + path.sep) ||
                !existsSync(absolutePath)) {
                throw new NotFoundException('The physical assignment file was not found.');
            }
            return {
                filePath: absolutePath,
                fileName: assignmentFile.fileName,
            };
        }
        // FACULTY: Delete a file from their own assignment
        async remove(userId, id) {
            const facultyId = await this.getFacultyId(userId);
            const assignmentFile = await this.prisma.assignmentFile.findUnique({
                where: { assignmentFileId: id },
                include: {
                    assignment: {
                        include: {
                            course: true,
                        },
                    },
                },
            });
            if (!assignmentFile) {
                throw new NotFoundException('Assignment file not found.');
            }
            if (assignmentFile.assignment.course.facultyId !== facultyId) {
                throw new ForbiddenException('You are not allowed to delete this assignment file.');
            }
            const absolutePath = path.resolve(process.cwd(), assignmentFile.filePath);
            const uploadDirectory = path.resolve(process.cwd(), 'uploads', 'assignments');
            if (!absolutePath.startsWith(uploadDirectory + path.sep)) {
                throw new BadRequestException('Invalid assignment file path.');
            }
            if (existsSync(absolutePath)) {
                await unlink(absolutePath);
            }
            return this.prisma.assignmentFile.delete({
                where: { assignmentFileId: id },
            });
        }
    };
    return AssignmentFileService = _classThis;
})();
export { AssignmentFileService };
