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
import { CreateRubricCategoryDto } from './dto/create-rubric-category.dto.js';
import { UpdateRubricCategoryDto } from './dto/update-rubric-category.dto.js';
let RubricCategoryController = (() => {
    let _classDecorators = [ApiTags('Rubric Categories'), ApiBearerAuth('JWT-auth'), Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _create_decorators;
    let _findAll_decorators;
    let _findOne_decorators;
    let _update_decorators;
    let _remove_decorators;
    var RubricCategoryController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _create_decorators = [Post('assignments/:assignmentId/rubric-categories'), Roles('Faculty'), ApiOperation({
                    summary: 'Create a rubric category',
                    description: 'Allows a Faculty member to create a rubric category for an assignment they own.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiBody({ type: CreateRubricCategoryDto }), ApiResponse({
                    status: 201,
                    description: 'Rubric category created successfully.',
                }), ApiResponse({ status: 400, description: 'Invalid assignment ID or request data.' }), ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' }), ApiResponse({ status: 403, description: 'You are not allowed to manage this assignment.' }), ApiResponse({ status: 404, description: 'Assignment or Faculty profile not found.' }), ApiResponse({ status: 409, description: 'Category name already exists in this assignment.' })];
            _findAll_decorators = [Get('assignments/:assignmentId/rubric-categories'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View all rubric categories',
                    description: 'Faculty can view categories for their own assignment. Students can view categories if they are actively enrolled in the assignment course.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiResponse({ status: 200, description: 'Rubric categories retrieved successfully.' }), ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' }), ApiResponse({ status: 403, description: 'You do not have permission to view these categories.' }), ApiResponse({ status: 404, description: 'Assignment or user profile not found.' })];
            _findOne_decorators = [Get('assignments/:assignmentId/rubric-categories/:id'), Roles('Faculty', 'Student'), ApiOperation({
                    summary: 'View one rubric category',
                    description: 'Allows Faculty and actively enrolled Students to view a specific rubric category belonging to the specified assignment.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiResponse({ status: 200, description: 'Rubric category retrieved successfully.' }), ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' }), ApiResponse({ status: 403, description: 'You do not have permission to view this category.' }), ApiResponse({ status: 404, description: 'Rubric category or assignment not found.' })];
            _update_decorators = [Patch('assignments/:assignmentId/rubric-categories/:id'), Roles('Faculty'), ApiOperation({
                    summary: 'Update a rubric category',
                    description: 'Allows a Faculty member to update the category name of a rubric category in their own assignment.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiBody({ type: UpdateRubricCategoryDto }), ApiResponse({ status: 200, description: 'Rubric category updated successfully.' }), ApiResponse({ status: 400, description: 'Invalid request data.' }), ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' }), ApiResponse({ status: 403, description: 'You are not allowed to update this category.' }), ApiResponse({ status: 404, description: 'Rubric category or assignment not found.' }), ApiResponse({ status: 409, description: 'Category name already exists in this assignment.' })];
            _remove_decorators = [Delete('assignments/:assignmentId/rubric-categories/:id'), Roles('Faculty'), ApiOperation({
                    summary: 'Delete a rubric category',
                    description: 'Allows a Faculty member to delete a category from their own assignment. A category cannot be deleted if it already contains rubric criteria.',
                }), ApiParam({
                    name: 'assignmentId',
                    description: 'ID of the assignment',
                    example: 1,
                }), ApiParam({
                    name: 'id',
                    description: 'ID of the rubric category',
                    example: 1,
                }), ApiResponse({ status: 200, description: 'Rubric category deleted successfully.' }), ApiResponse({ status: 400, description: 'Category cannot be deleted because it contains rubric criteria.' }), ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' }), ApiResponse({ status: 403, description: 'You are not allowed to delete this category.' }), ApiResponse({ status: 404, description: 'Rubric category or assignment not found.' })];
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            RubricCategoryController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        rubricCategoryService = __runInitializers(this, _instanceExtraInitializers);
        constructor(rubricCategoryService) {
            this.rubricCategoryService = rubricCategoryService;
        }
        // FACULTY: Create category
        create(req, assignmentId, dto) {
            return this.rubricCategoryService.create(req.user.userId, assignmentId, dto);
        }
        // FACULTY AND STUDENT: View all categories
        findAll(req, assignmentId) {
            if (req.user.role === 'Faculty') {
                return this.rubricCategoryService.findAllForFaculty(req.user.userId, assignmentId);
            }
            return this.rubricCategoryService.findAllForStudent(req.user.userId, assignmentId);
        }
        // FACULTY AND STUDENT: View one category
        findOne(req, assignmentId, id) {
            if (req.user.role === 'Faculty') {
                return this.rubricCategoryService.findOneForFaculty(req.user.userId, assignmentId, id);
            }
            return this.rubricCategoryService.findOneForStudent(req.user.userId, assignmentId, id);
        }
        // FACULTY: Update category
        update(req, assignmentId, id, dto) {
            return this.rubricCategoryService.update(req.user.userId, assignmentId, id, dto);
        }
        // FACULTY: Delete category
        remove(req, assignmentId, id) {
            return this.rubricCategoryService.remove(req.user.userId, assignmentId, id);
        }
    };
    return RubricCategoryController = _classThis;
})();
export { RubricCategoryController };
