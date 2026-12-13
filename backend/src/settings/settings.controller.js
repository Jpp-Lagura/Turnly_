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
import { Controller, Delete, Get, Patch, Post, UseGuards, } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { assertSettingsOwner } from '../common/resource-api.helpers.js';
let SettingsController = (() => {
    let _classDecorators = [Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAllSettings_decorators;
    let _createSettings_decorators;
    let _updateSettings_decorators;
    let _findAllSessions_decorators;
    let _removeSession_decorators;
    var SettingsController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAllSettings_decorators = [Get('settings')];
            _createSettings_decorators = [Post('settings')];
            _updateSettings_decorators = [Patch('settings/:id')];
            _findAllSessions_decorators = [Get('sessions')];
            _removeSession_decorators = [Delete('sessions/:id')];
            __esDecorate(this, null, _findAllSettings_decorators, { kind: "method", name: "findAllSettings", static: false, private: false, access: { has: obj => "findAllSettings" in obj, get: obj => obj.findAllSettings }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createSettings_decorators, { kind: "method", name: "createSettings", static: false, private: false, access: { has: obj => "createSettings" in obj, get: obj => obj.createSettings }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateSettings_decorators, { kind: "method", name: "updateSettings", static: false, private: false, access: { has: obj => "updateSettings" in obj, get: obj => obj.updateSettings }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findAllSessions_decorators, { kind: "method", name: "findAllSessions", static: false, private: false, access: { has: obj => "findAllSessions" in obj, get: obj => obj.findAllSessions }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _removeSession_decorators, { kind: "method", name: "removeSession", static: false, private: false, access: { has: obj => "removeSession" in obj, get: obj => obj.removeSession }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            SettingsController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma = __runInitializers(this, _instanceExtraInitializers);
        constructor(prisma) {
            this.prisma = prisma;
        }
        findAllSettings(req) {
            return this.prisma.userSettings.findMany({
                where: req.user.role === 'Admin' ? {} : { userId: req.user.userId },
            });
        }
        createSettings(body, req) {
            return this.prisma.userSettings.create({
                data: {
                    id: String(body.id ?? randomUUID()),
                    userId: req.user.userId,
                    profile: (body.profile ?? {}),
                    workspace: (body.workspace ?? {}),
                    appearance: (body.appearance ?? {}),
                    notifications: (body.notifications ?? {}),
                    account: (body.account ?? {}),
                },
            });
        }
        async updateSettings(id, body, req) {
            await assertSettingsOwner(this.prisma, id, req);
            return this.prisma.userSettings.update({
                where: { id },
                data: {
                    profile: body.profile,
                    workspace: body.workspace,
                    appearance: body.appearance,
                    notifications: body.notifications,
                    account: body.account,
                },
            });
        }
        findAllSessions(req) {
            return this.prisma.userSession.findMany({
                where: req.user.role === 'Admin' ? {} : { userId: req.user.userId },
                orderBy: { lastActive: 'desc' },
            });
        }
        async removeSession(id, req) {
            const session = await this.prisma.userSession.findUnique({ where: { id } });
            if (!session || (req.user.role !== 'Admin' && session.userId !== req.user.userId)) {
                throw new NotFoundException('Session not found.');
            }
            return this.prisma.userSession.delete({ where: { id } });
        }
    };
    return SettingsController = _classThis;
})();
export { SettingsController };
