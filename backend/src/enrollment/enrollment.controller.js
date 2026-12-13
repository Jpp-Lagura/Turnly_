var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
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
import { Controller, Post, Get, Delete, UseGuards, } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
let EnrollmentController = (() => {
    let _classDecorators = [ApiTags('Course Enrollment'), ApiBearerAuth('JWT-auth'), Controller('enrollments'), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _enroll_decorators;
    let _findAll_decorators;
    let _findMyCourses_decorators;
    let _findCourseAssignments_decorators;
    let _findCourseStudents_decorators;
    let _dropCourse_decorators;
    let _removeEnrollment_decorators;
    var EnrollmentController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _enroll_decorators = [Post(), Roles('Student', 'Faculty'), ApiOperation({
                    summary: 'Enroll in a course',
                    description: 'Allows a student to enroll in a course using its course code.',
                }), ApiResponse({
                    status: 201,
                    description: 'Successfully enrolled in the course.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid course code or request data.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only students can enroll in courses.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course or student not found.',
                }), ApiResponse({
                    status: 409,
                    description: 'Student is already enrolled in the course.',
                })];
            _findAll_decorators = [Get(), Roles('Student', 'Faculty', 'Admin')];
            _findMyCourses_decorators = [Get('my-courses'), Roles('Student'), ApiOperation({
                    summary: 'View my enrolled courses',
                    description: 'Returns the courses enrolled by the authenticated student.',
                }), ApiResponse({
                    status: 200,
                    description: 'Successfully retrieved the student enrolled courses.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only students can access this endpoint.',
                })];
            _findCourseAssignments_decorators = [Get('course/:courseId/assignments'), Roles('Student'), ApiOperation({
                    summary: 'View assignments and related files and grades',
                    description: 'Returns all assignments in an actively enrolled course, including Faculty-uploaded assignment files, the authenticated student own submission and submission file details, and grade information when available.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the enrolled course.',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Successfully retrieved the course, assignments, assignment files, the student own submissions, and available grades.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only students can access this endpoint.',
                }), ApiResponse({
                    status: 404,
                    description: 'Student profile or active enrollment not found.',
                })];
            _findCourseStudents_decorators = [Get('course/:courseId/students'), Roles('Faculty'), ApiOperation({
                    summary: 'View students enrolled in a course',
                    description: 'Allows faculty to view students enrolled in their own course.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course.',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Successfully retrieved the enrolled students.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only faculty who own the course can access this endpoint.',
                }), ApiResponse({
                    status: 404,
                    description: 'Course not found.',
                })];
            _dropCourse_decorators = [Delete('course/:courseId'), Roles('Student'), ApiOperation({
                    summary: 'Drop an enrolled course',
                    description: 'Allows a student to drop a course they are enrolled in.',
                }), ApiParam({
                    name: 'courseId',
                    type: Number,
                    description: 'ID of the course to drop.',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Successfully dropped the course.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid course ID.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only students can drop courses.',
                }), ApiResponse({
                    status: 404,
                    description: 'Enrollment or course not found.',
                })];
            _removeEnrollment_decorators = [Delete(':id'), Roles('Student', 'Faculty')];
            __esDecorate(this, null, _enroll_decorators, { kind: "method", name: "enroll", static: false, private: false, access: { has: obj => "enroll" in obj, get: obj => obj.enroll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findMyCourses_decorators, { kind: "method", name: "findMyCourses", static: false, private: false, access: { has: obj => "findMyCourses" in obj, get: obj => obj.findMyCourses }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findCourseAssignments_decorators, { kind: "method", name: "findCourseAssignments", static: false, private: false, access: { has: obj => "findCourseAssignments" in obj, get: obj => obj.findCourseAssignments }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findCourseStudents_decorators, { kind: "method", name: "findCourseStudents", static: false, private: false, access: { has: obj => "findCourseStudents" in obj, get: obj => obj.findCourseStudents }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _dropCourse_decorators, { kind: "method", name: "dropCourse", static: false, private: false, access: { has: obj => "dropCourse" in obj, get: obj => obj.dropCourse }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _removeEnrollment_decorators, { kind: "method", name: "removeEnrollment", static: false, private: false, access: { has: obj => "removeEnrollment" in obj, get: obj => obj.removeEnrollment }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            EnrollmentController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        enrollmentService = __runInitializers(this, _instanceExtraInitializers);
        constructor(enrollmentService) {
            this.enrollmentService = enrollmentService;
        }
        // Student: Enroll in a course using its code
        enroll(req, dto) {
            return this.enrollmentService.enroll(req.user.userId, dto, req.user.role);
        }
        findAll(req) {
            return this.enrollmentService.findAll(req.user.userId, req.user.role);
        }
        // Student: View their enrolled courses
        findMyCourses(req) {
            return this.enrollmentService.findMyCourses(req.user.userId);
        }
        // Student: View assignments, assignment files,
        // own submission files, and grades in an enrolled course
        findCourseAssignments(req, courseId) {
            return this.enrollmentService.findCourseAssignments(req.user.userId, courseId);
        }
        // Faculty: View students enrolled in their course
        findCourseStudents(req, courseId) {
            return this.enrollmentService.findCourseStudents(req.user.userId, courseId);
        }
        // Student: Drop an enrolled course
        dropCourse(req, courseId) {
            return this.enrollmentService.dropCourse(req.user.userId, courseId);
        }
        removeEnrollment(req, enrollmentId) {
            return this.enrollmentService.removeEnrollment(req.user.userId, req.user.role, enrollmentId);
        }
    };
    return EnrollmentController = _classThis;
})();
export { EnrollmentController };
