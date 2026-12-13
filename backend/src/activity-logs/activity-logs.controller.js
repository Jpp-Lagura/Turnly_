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
import { Roles } from '../auth/decorators/roles.decorator.js';
import { dateValue, requiredString, } from '../common/resource-api.helpers.js';
let ActivityLogsController = (() => {
    let _classDecorators = [Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findTransactions_decorators;
    let _createTransaction_decorators;
    let _findActivityLogs_decorators;
    let _createActivityLog_decorators;
    let _updateActivityLog_decorators;
    let _removeActivityLog_decorators;
    var ActivityLogsController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findTransactions_decorators = [Get('transactions'), Roles('Admin')];
            _createTransaction_decorators = [Post('transactions')];
            _findActivityLogs_decorators = [Get('activity_logs'), Roles('Admin')];
            _createActivityLog_decorators = [Post('activity_logs')];
            _updateActivityLog_decorators = [Patch('activity_logs/:id'), Roles('Admin')];
            _removeActivityLog_decorators = [Delete('activity_logs/:id'), Roles('Admin')];
            __esDecorate(this, null, _findTransactions_decorators, { kind: "method", name: "findTransactions", static: false, private: false, access: { has: obj => "findTransactions" in obj, get: obj => obj.findTransactions }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createTransaction_decorators, { kind: "method", name: "createTransaction", static: false, private: false, access: { has: obj => "createTransaction" in obj, get: obj => obj.createTransaction }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _findActivityLogs_decorators, { kind: "method", name: "findActivityLogs", static: false, private: false, access: { has: obj => "findActivityLogs" in obj, get: obj => obj.findActivityLogs }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createActivityLog_decorators, { kind: "method", name: "createActivityLog", static: false, private: false, access: { has: obj => "createActivityLog" in obj, get: obj => obj.createActivityLog }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _updateActivityLog_decorators, { kind: "method", name: "updateActivityLog", static: false, private: false, access: { has: obj => "updateActivityLog" in obj, get: obj => obj.updateActivityLog }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _removeActivityLog_decorators, { kind: "method", name: "removeActivityLog", static: false, private: false, access: { has: obj => "removeActivityLog" in obj, get: obj => obj.removeActivityLog }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            ActivityLogsController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma = __runInitializers(this, _instanceExtraInitializers);
        constructor(prisma) {
            this.prisma = prisma;
        }
        findTransactions() {
            return this.prisma.activityTransaction.findMany({ orderBy: { time: 'desc' } });
        }
        createTransaction(body) {
            return this.prisma.activityTransaction.create({
                data: {
                    id: String(body.id ?? randomUUID()),
                    time: dateValue(body.time, 'time'),
                    type: requiredString(body.type, 'type'),
                    actor: requiredString(body.actor, 'actor'),
                    actorRole: String(body.actorRole ?? ''),
                    actorEmail: String(body.actorEmail ?? ''),
                    userId: body.userId == null ? undefined : String(body.userId),
                    description: String(body.description ?? ''),
                    activityCount: Number(body.activityCount ?? 1),
                    status: String(body.status ?? 'Success'),
                    course: body.course == null ? undefined : String(body.course),
                    route: body.route == null ? undefined : String(body.route),
                    location: body.location == null ? undefined : String(body.location),
                    device: body.device == null ? undefined : String(body.device),
                    ip: body.ip == null ? undefined : String(body.ip),
                    timeline: (body.timeline ?? []),
                },
            });
        }
        findActivityLogs() {
            return this.prisma.activityLog.findMany({ orderBy: { timestamp: 'desc' } });
        }
        createActivityLog(body) {
            return this.prisma.activityLog.create({
                data: {
                    id: String(body.id ?? randomUUID()),
                    user_id: body.user_id == null ? undefined : String(body.user_id),
                    username: String(body.username ?? 'Unknown user'),
                    user_role: String(body.user_role ?? 'System'),
                    activity_type: String(body.activity_type ?? 'USER_ACTION'),
                    module: String(body.module ?? 'Workspace'),
                    action: String(body.action ?? 'VIEW'),
                    description: String(body.description ?? ''),
                    reference_id: body.reference_id == null ? undefined : String(body.reference_id),
                    timestamp: dateValue(body.timestamp, 'timestamp'),
                    archived: Boolean(body.archived),
                    archived_at: body.archived_at ? dateValue(body.archived_at, 'archived_at') : null,
                },
            });
        }
        updateActivityLog(id, body) {
            return this.prisma.activityLog.update({
                where: { id },
                data: {
                    archived: typeof body.archived === 'boolean' ? body.archived : undefined,
                    archived_at: body.archived_at === null
                        ? null
                        : body.archived_at
                            ? dateValue(body.archived_at, 'archived_at')
                            : undefined,
                },
            });
        }
        removeActivityLog(id) {
            return this.prisma.activityLog.delete({ where: { id } });
        }
    };
    return ActivityLogsController = _classThis;
})();
export { ActivityLogsController };
