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
import { CreateDepartmentDto } from './dto/create-department.dto.js';
import { UpdateDepartmentDto } from './dto/update-department.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiBody, } from '@nestjs/swagger';
let DepartmentController = (() => {
    let _classDecorators = [ApiTags('Department Management'), ApiBearerAuth('JWT-auth'), Controller('departments'), UseGuards(JwtAuthGuard, RolesGuard), Roles('Admin')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _create_decorators;
    let _findAll_decorators;
    let _findOne_decorators;
    let _update_decorators;
    let _remove_decorators;
    var DepartmentController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _create_decorators = [Post(), ApiOperation({
                    summary: 'Create a department',
                    description: 'Admin can create a new department.',
                }), ApiBody({ type: CreateDepartmentDto }), ApiResponse({
                    status: 201,
                    description: 'Department created successfully.',
                }), ApiResponse({
                    status: 409,
                    description: 'Department already exists.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. Valid JWT token required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Only Admin can create departments.',
                })];
            _findAll_decorators = [Get(), ApiOperation({
                    summary: 'View all departments',
                    description: 'Admin can retrieve the list of all departments.',
                }), ApiResponse({
                    status: 200,
                    description: 'Departments retrieved successfully.',
                })];
            _findOne_decorators = [Get(':id'), ApiOperation({
                    summary: 'View one department',
                    description: 'Admin can retrieve a department using its ID.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'Department ID.',
                }), ApiResponse({
                    status: 200,
                    description: 'Department retrieved successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Department not found.',
                })];
            _update_decorators = [Patch(':id'), ApiOperation({
                    summary: 'Update a department',
                    description: 'Admin can update department information.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'Department ID to update.',
                }), ApiBody({ type: UpdateDepartmentDto }), ApiResponse({
                    status: 200,
                    description: 'Department updated successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Department not found.',
                })];
            _remove_decorators = [Delete(':id'), ApiOperation({
                    summary: 'Delete a department',
                    description: 'Admin can delete a department.',
                }), ApiParam({
                    name: 'id',
                    type: Number,
                    example: 1,
                    description: 'Department ID to delete.',
                }), ApiResponse({
                    status: 200,
                    description: 'Department deleted successfully.',
                }), ApiResponse({
                    status: 404,
                    description: 'Department not found.',
                }), ApiResponse({
                    status: 409,
                    description: 'Department cannot be deleted because it is being used.',
                })];
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findOne_decorators, { kind: "method", name: "findOne", static: false, private: false, access: { has: obj => "findOne" in obj, get: obj => obj.findOne }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            DepartmentController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        departmentService = __runInitializers(this, _instanceExtraInitializers);
        constructor(departmentService) {
            this.departmentService = departmentService;
        }
        // Admin: Create department
        create(dto) {
            return this.departmentService.create(dto);
        }
        // Admin: View all departments
        findAll() {
            return this.departmentService.findAll();
        }
        // Admin: View one department
        findOne(id) {
            return this.departmentService.findOne(id);
        }
        // Admin: Update department
        update(id, dto) {
            return this.departmentService.update(id, dto);
        }
        // Admin: Delete department
        remove(id) {
            return this.departmentService.remove(id);
        }
    };
    return DepartmentController = _classThis;
})();
export { DepartmentController };
