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
import { Controller, Post, Patch, Get, UseGuards, } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
import { CreateGradingDto } from './dto/create-grading.dto.js';
import { UpdateGradingDto } from './dto/update-grading.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
let GradingController = (() => {
    let _classDecorators = [ApiTags('Grading'), ApiBearerAuth('JWT-auth'), Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _create_decorators;
    let _update_decorators;
    let _findGrade_decorators;
    let _findAssignmentGrades_decorators;
    let _findMyGrades_decorators;
    var GradingController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _create_decorators = [Post('assignments/:assignmentId/submissions/:submissionId/grade'), Roles('Faculty'), ApiOperation({
                    summary: 'Grade a student submission',
                    description: 'Allows Faculty to create a grade for a student\'s submission.'
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'submissionId',
                    type: Number,
                    description: 'ID of the student submission',
                    example: 1,
                }), ApiBody({ type: CreateGradingDto }), ApiResponse({
                    status: 201,
                    description: 'Submission graded successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid request or submission cannot be graded.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Faculty can grade submissions.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment or submission not found.',
                })];
            _update_decorators = [Patch('assignments/:assignmentId/submissions/:submissionId/grade'), Roles('Faculty'), ApiOperation({
                    summary: 'Update a submission grade',
                    description: 'Allows Faculty to update an existing grade for a student submission.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'submissionId',
                    type: Number,
                    description: 'ID of the student submission',
                    example: 1,
                }), ApiBody({ type: UpdateGradingDto }), ApiResponse({
                    status: 200,
                    description: 'Grade updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid request or grade cannot be updated.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Faculty can update grades.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment or submission grade not found.',
                })];
            _findGrade_decorators = [Get('assignments/:assignmentId/submissions/:submissionId/grade'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View a submission grade',
                    description: 'Allows Faculty and the Student to view the grade for a specific submission, subject to service-level access checks.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'submissionId',
                    type: Number,
                    description: 'ID of the student submission',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Submission grade retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. User cannot access this grade.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment, submission, or grade not found.',
                })];
            _findAssignmentGrades_decorators = [Get('assignments/:assignmentId/grades'), Roles('Faculty'), ApiOperation({
                    summary: 'View all grades for an assignment',
                    description: 'Allows Faculty to retrieve the grades of students for a specific assignment.',
                }), ApiParam({
                    name: 'assignmentId',
                    type: Number,
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Assignment grades retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only the Faculty who manages the course can access its grades.',
                }), ApiResponse({
                    status: 404,
                    description: 'Assignment not found.',
                })];
            _findMyGrades_decorators = [Get('grades/my'), Roles('Student'), ApiOperation({
                    summary: 'View my grades',
                    description: 'Allows a Student to retrieve their own grades.'
                }), ApiResponse({
                    status: 200,
                    description: 'Student grades retrieved successfully.'
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.'
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Only Students can access this endpoint.'
                })];
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findGrade_decorators, { kind: "method", name: "findGrade", static: false, private: false, access: { has: obj => "findGrade" in obj, get: obj => obj.findGrade }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAssignmentGrades_decorators, { kind: "method", name: "findAssignmentGrades", static: false, private: false, access: { has: obj => "findAssignmentGrades" in obj, get: obj => obj.findAssignmentGrades }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findMyGrades_decorators, { kind: "method", name: "findMyGrades", static: false, private: false, access: { has: obj => "findMyGrades" in obj, get: obj => obj.findMyGrades }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            GradingController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        gradingService = __runInitializers(this, _instanceExtraInitializers);
        constructor(gradingService) {
            this.gradingService = gradingService;
        }
        // Faculty: Grade a student's submission
        create(req, assignmentId, submissionId, dto) {
            return this.gradingService.create(req.user.userId, assignmentId, submissionId, dto);
        }
        // Faculty: Update an existing grade
        update(req, assignmentId, submissionId, dto) {
            return this.gradingService.update(req.user.userId, assignmentId, submissionId, dto);
        }
        // Faculty and Student: View a specific submission grade
        findGrade(req, assignmentId, submissionId) {
            return this.gradingService.findGrade(req.user.userId, assignmentId, submissionId);
        }
        // Faculty: View all grades for an assignment
        findAssignmentGrades(req, assignmentId) {
            return this.gradingService.findAssignmentGrades(req.user.userId, assignmentId);
        }
        // Student: View their own grades
        findMyGrades(req) {
            return this.gradingService.findMyGrades(req.user.userId);
        }
    };
    return GradingController = _classThis;
})();
export { GradingController };
