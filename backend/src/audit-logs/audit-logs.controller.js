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
import { Controller, Delete, Get, Post, UseGuards, } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { dateValue, requiredString, } from '../common/resource-api.helpers.js';
let AuditLogsController = (() => {
    let _classDecorators = [Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAll_decorators;
    let _create_decorators;
    let _remove_decorators;
    var AuditLogsController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAll_decorators = [Get('audit_logs'), Roles('Admin')];
            _create_decorators = [Post('audit_logs')];
            _remove_decorators = [Delete('audit_logs/:id'), Roles('Admin')];
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AuditLogsController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma = __runInitializers(this, _instanceExtraInitializers);
        constructor(prisma) {
            this.prisma = prisma;
        }
        findAll() {
            return this.prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' } });
        }
        create(body) {
            return this.prisma.auditLog.create({
                data: {
                    id: String(body.id ?? randomUUID()),
                    event_id: requiredString(body.event_id, 'event_id'),
                    actor_id: body.actor_id == null ? undefined : String(body.actor_id),
                    actor_username: String(body.actor_username ?? 'Unknown actor'),
                    actor_role: String(body.actor_role ?? 'Unauthenticated'),
                    event_category: String(body.event_category ?? 'ADMINISTRATIVE'),
                    action: String(body.action ?? 'ADMIN_ACTION'),
                    target_type: String(body.target_type ?? 'SYSTEM'),
                    target_id: body.target_id == null ? undefined : String(body.target_id),
                    old_values: body.old_values,
                    new_values: body.new_values,
                    status: String(body.status ?? 'SUCCESS'),
                    ip_address: body.ip_address == null ? undefined : String(body.ip_address),
                    correlation_id: body.correlation_id == null ? undefined : String(body.correlation_id),
                    timestamp: dateValue(body.timestamp, 'timestamp'),
                    previous_hash: body.previous_hash == null ? undefined : String(body.previous_hash),
                    integrity_hash: body.integrity_hash == null ? undefined : String(body.integrity_hash),
                },
            });
        }
        remove(id) {
            return this.prisma.auditLog.delete({ where: { id } });
        }
    };
    return AuditLogsController = _classThis;
})();
export { AuditLogsController };
