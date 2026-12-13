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
import { UpdateFacultyDto } from './dto/update-faculty.dto.js';
import { ChangeFacultyPasswordDto } from './dto/change-faculty-password.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiBody, } from '@nestjs/swagger';
let FacultyController = (() => {
    let _classDecorators = [ApiTags('Faculty Management'), ApiBearerAuth('JWT-auth'), Controller('faculty'), UseGuards(JwtAuthGuard, RolesGuard), Roles('Faculty')];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findMyProfile_decorators;
    let _updateMyProfile_decorators;
    let _changePassword_decorators;
    var FacultyController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findMyProfile_decorators = [Get('profile/me'), ApiOperation({
                    summary: 'View own faculty profile',
                    description: 'Allows a Faculty member to retrieve their own profile using their authenticated account.',
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty profile retrieved successfully.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            _updateMyProfile_decorators = [Patch('profile/me'), ApiOperation({
                    summary: 'Update own faculty profile',
                    description: 'Allows a Faculty member to update their own profile information.',
                }), ApiBody({
                    type: UpdateFacultyDto,
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty profile updated successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid profile information.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            _changePassword_decorators = [Patch('change-password'), ApiOperation({
                    summary: 'Change own faculty password',
                    description: 'Allows a Faculty member to change their password by providing their current password and confirming the new password.',
                }), ApiBody({
                    type: ChangeFacultyPasswordDto,
                }), ApiResponse({
                    status: 200,
                    description: 'Faculty password changed successfully.',
                }), ApiResponse({
                    status: 400,
                    description: 'Invalid password information or new password confirmation does not match.',
                }), ApiResponse({
                    status: 401,
                    description: 'Unauthorized. A valid JWT token is required, or the current password is incorrect.',
                }), ApiResponse({
                    status: 403,
                    description: 'Forbidden. Faculty access is required.',
                })];
            __esDecorate(this, null, _findMyProfile_decorators, { kind: "method", name: "findMyProfile", static: false, private: false, access: { has: obj => "findMyProfile" in obj, get: obj => obj.findMyProfile }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateMyProfile_decorators, { kind: "method", name: "updateMyProfile", static: false, private: false, access: { has: obj => "updateMyProfile" in obj, get: obj => obj.updateMyProfile }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _changePassword_decorators, { kind: "method", name: "changePassword", static: false, private: false, access: { has: obj => "changePassword" in obj, get: obj => obj.changePassword }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            FacultyController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        facultyService = __runInitializers(this, _instanceExtraInitializers);
        constructor(facultyService) {
            this.facultyService = facultyService;
        }
        // Faculty: View own profile
        findMyProfile(req) {
            return this.facultyService.findMyProfile(req.user.userId);
        }
        // Faculty: Update own name
        updateMyProfile(req, dto) {
            return this.facultyService.updateMyProfile(req.user.userId, dto);
        }
        // Faculty: Change own password
        changePassword(req, dto) {
            return this.facultyService.changePassword(req.user.userId, dto.currentPassword, dto.newPassword, dto.confirmPassword);
        }
    };
    return FacultyController = _classThis;
})();
export { FacultyController };
