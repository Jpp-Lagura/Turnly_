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
import { Controller, Get, Patch, Post, UseGuards, NotFoundException, } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { assertFacultySubmission, requiredString, toInteger, } from '../common/resource-api.helpers.js';
let FeedbackController = (() => {
    let _classDecorators = [Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAll_decorators;
    let _create_decorators;
    let _update_decorators;
    var FeedbackController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAll_decorators = [Get('feedback')];
            _create_decorators = [Post('feedback')];
            _update_decorators = [Patch('feedback/:id')];
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _update_decorators, { kind: "method", name: "update", static: false, private: false, access: { has: obj => "update" in obj, get: obj => obj.update }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            FeedbackController = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma = __runInitializers(this, _instanceExtraInitializers);
        constructor(prisma) {
            this.prisma = prisma;
        }
        findAll(req) {
            const where = req.user.role === 'Student'
                ? { submission: { student: { userId: req.user.userId } } }
                : req.user.role === 'Faculty'
                    ? {
                        submission: {
                            assignment: { course: { faculty: { userId: req.user.userId } } },
                        },
                    }
                    : {};
            return this.prisma.rubricFeedback.findMany({
                where,
                orderBy: { createdAt: 'desc' },
            });
        }
        async create(body, req) {
            const submissionId = toInteger(body.submissionId, 'submissionId');
            await assertFacultySubmission(this.prisma, submissionId, req);
            return this.prisma.rubricFeedback.create({
                data: {
                    id: String(body.id ?? randomUUID()),
                    submissionId,
                    facultyId: String(body.facultyId ?? req.user.userId),
                    comment: requiredString(body.comment, 'comment'),
                    source: typeof body.source === 'string' ? body.source : 'submissions',
                    revise: body.revise == null ? undefined : body.revise,
                },
            });
        }
        async update(id, body, req) {
            const existing = await this.prisma.rubricFeedback.findUnique({ where: { id } });
            if (!existing)
                throw new NotFoundException('Feedback not found.');
            await assertFacultySubmission(this.prisma, existing.submissionId, req);
            return this.prisma.rubricFeedback.update({
                where: { id },
                data: {
                    comment: typeof body.comment === 'string' ? body.comment : undefined,
                    revise: body.revise == null ? undefined : body.revise,
                },
            });
        }
    };
    return FeedbackController = _classThis;
})();
export { FeedbackController };
