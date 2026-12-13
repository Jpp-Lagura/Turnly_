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
import { Controller, Get, Patch, UseGuards, } from '@nestjs/common';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiBody, } from '@nestjs/swagger';
let StudentController = (() => {
    let _classDecorators = [ApiTags('Student Management'), ApiBearerAuth('JWT-auth'), Controller('students'), UseGuards(JwtAuthGuard, RolesGuard), Roles('Student')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _getMyProfile_decorators;
    let _updateMyProfile_decorators;
    let _changePassword_decorators;
    var StudentController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _getMyProfile_decorators = [Get('profile'), ApiOperation({
                    summary: 'View my student profile',
                    description: 'Allows the authenticated Student to view their own profile.',
                }), ApiResponse({
                    status: 200,
                    description: 'Student profile retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. Valid JWT token required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Only Students can access this endpoint.',
                })];
            _updateMyProfile_decorators = [Patch('profile'), ApiOperation({
                    summary: 'Update my student profile',
                    description: 'Allows the authenticated Student to update their own profile information, such as their name.',
                }), ApiBody({ type: UpdateStudentDto }), ApiResponse({
                    status: 200,
                    description: 'Student profile updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid profile information.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. Valid JWT token required.',
                })];
            _changePassword_decorators = [Patch('change-password'), ApiOperation({
                    summary: 'Change my password',
                    description: 'Allows the authenticated Student to change their password after providing their current password.',
                }), ApiBody({ type: ChangePasswordDto }), ApiResponse({
                    status: 200,
                    description: 'Password changed successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid password information or password confirmation mismatch.',
                }), ApiResponse({
                    status: 401,
                    description: 'Current password is incorrect or user is unauthorized.',
                })];
            __esDecorate(this, null, _getMyProfile_decorators, { kind: "method", name: "getMyProfile", static: false, private: false, access: { has: obj => "getMyProfile" in obj, get: obj => obj.getMyProfile }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateMyProfile_decorators, { kind: "method", name: "updateMyProfile", static: false, private: false, access: { has: obj => "updateMyProfile" in obj, get: obj => obj.updateMyProfile }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _changePassword_decorators, { kind: "method", name: "changePassword", static: false, private: false, access: { has: obj => "changePassword" in obj, get: obj => obj.changePassword }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            StudentController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        studentService = __runInitializers(this, _instanceExtraInitializers);
        constructor(studentService) {
            this.studentService = studentService;
        }
        // Student: View own profile
        getMyProfile(req) {
            return this.studentService.findMyProfile(req.user.userId);
        }
        // Student: Update own profile
        updateMyProfile(req, dto) {
            return this.studentService.updateMyProfile(req.user.userId, dto);
        }
        // Student: Change own password
        changePassword(req, dto) {
            return this.studentService.changePassword(req.user.userId, dto.currentPassword, dto.newPassword, dto.confirmPassword);
        }
    };
    return StudentController = _classThis;
})();
export { StudentController };
