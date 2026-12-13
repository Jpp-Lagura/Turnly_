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
import { Controller, Get, Post, Patch, Delete, UseGuards, } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CreateRubricDto } from './dto/create-rubric.dto.js';
import { UpdateRubricDto } from './dto/update-rubric.dto.js';
let RubricController = (() => {
    let _classDecorators = [ApiTags('Rubrics'), ApiBearerAuth('JWT-auth'), Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _create_decorators;
    let _findAll_decorators;
    let _findOne_decorators;
    let _update_decorators;
    let _remove_decorators;
    var RubricController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _create_decorators = [Post('assignments/:assignmentId/rubric-categories/:categoryId/rubrics'), Roles('Faculty'), ApiOperation({
                    summary: 'Create a rubric criterion',
                    description: 'Allows Faculty to create a rubric criterion under a category of their own assignment. The selected Course Outcome must belong to the same course as the assignment.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'categoryId',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiBody({ type: CreateRubricDto }), ApiResponse({
                    status: 201,
                    description: 'Rubric criterion created successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'The selected Course Outcome does not belong to the assignment course.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'You are not allowed to manage rubrics for this assignment.',
                }), ApiResponse({
                    status: 404,
                    description: 'Rubric category, Course Outcome, or Faculty profile not found.',
                })];
            _findAll_decorators = [Get('assignments/:assignmentId/rubric-categories/:categoryId/rubrics'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View all rubrics in a category',
                    description: 'Faculty can view rubrics for their own assignment. Students can view rubrics if they are actively enrolled in the assignment course.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'categoryId',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Rubrics retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'You are not allowed to view these rubrics.',
                }), ApiResponse({
                    status: 404,
                    description: 'Rubric category or user profile not found.',
                })];
            _findOne_decorators = [Get('assignments/:assignmentId/rubric-categories/:categoryId/rubrics/:id'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View one rubric criterion',
                    description: 'Allows Faculty and actively enrolled Students to view a specific rubric criterion belonging to the specified assignment and category.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'categoryId',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    description: 'ID of the rubric criterion',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Rubric retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'You are not allowed to view this rubric.',
                }), ApiResponse({
                    status: 404,
                    description: 'Rubric, category, or assignment relationship not found.',
                })];
            _update_decorators = [Patch('assignments/:assignmentId/rubric-categories/:categoryId/rubrics/:id'), Roles('Faculty'), ApiOperation({
                    summary: 'Update a rubric criterion',
                    description: 'Allows Faculty to update a rubric criterion belonging to a category in their own assignment. The Course Outcome, if changed, must belong to the same course.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'categoryId',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    description: 'ID of the rubric criterion',
                    example: 1,
                }), ApiBody({ type: UpdateRubricDto }), ApiResponse({
                    status: 200,
                    description: 'Rubric updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'The selected Course Outcome does not belong to the assignment course.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'You are not allowed to update this rubric.',
                }), ApiResponse({
                    status: 404,
                    description: 'Rubric, category, or Course Outcome not found.',
                })];
            _remove_decorators = [Delete('assignments/:assignmentId/rubric-categories/:categoryId/rubrics/:id'), Roles('Faculty'), ApiOperation({
                    summary: 'Delete a rubric criterion',
                    description: 'Allows Faculty to delete a rubric criterion from their own assignment. A rubric cannot be deleted if it is already used in grading records.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'categoryId',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    description: 'ID of the rubric criterion',
                    example: 1,
                }), ApiResponse({
                    status: 200,
                    description: 'Rubric deleted successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Rubric cannot be deleted because it is already used in grading records.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. JWT token is missing or invalid.',
                }), ApiResponse({
                    status: 403,
                    description: 'You are not allowed to delete this rubric.',
                }), ApiResponse({
                    status: 404,
                    description: 'Rubric or category not found.',
                })];
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RubricController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        rubricService = __runInitializers(this, _instanceExtraInitializers);
        constructor(rubricService) {
            this.rubricService = rubricService;
        }
        // FACULTY: Create a rubric
        create(req, assignmentId, categoryId, dto) {
            return this.rubricService.create(req.user.userId, assignmentId, categoryId, dto);
        }
        // FACULTY AND STUDENT: View all rubrics in a category
        findAll(req, assignmentId, categoryId) {
            if (req.user.role === 'Faculty') {
                return this.rubricService.findAllForFaculty(req.user.userId, assignmentId, categoryId);
            }
            return this.rubricService.findAllForStudent(req.user.userId, assignmentId, categoryId);
        }
        // FACULTY AND STUDENT: View one rubric
        findOne(req, assignmentId, categoryId, id) {
            if (req.user.role === 'Faculty') {
                return this.rubricService.findOneForFaculty(req.user.userId, assignmentId, categoryId, id);
            }
            return this.rubricService.findOneForStudent(req.user.userId, assignmentId, categoryId, id);
        }
        // FACULTY: Update a rubric
        update(req, assignmentId, categoryId, id, dto) {
            return this.rubricService.update(req.user.userId, assignmentId, categoryId, id, dto);
        }
        // FACULTY: Delete a rubric
        remove(req, assignmentId, categoryId, id) {
            return this.rubricService.remove(req.user.userId, assignmentId, categoryId, id);
        }
    };
    return RubricController = _classThis;
})();
export { RubricController };
