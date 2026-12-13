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
import { Controller, Delete, Get, NotFoundException, Post, UseGuards, } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { assertFacultySubmission, decimal, requiredString, toInteger, } from '../common/resource-api.helpers.js';
let SubmissionRubricScoresController = (() => {
    let _classDecorators = [Controller(), UseGuards(JwtAuthGuard, RolesGuard)];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    let _instanceExtraInitializers = [];
    let _findAll_decorators;
    let _create_decorators;
    let _remove_decorators;
    var SubmissionRubricScoresController = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            _findAll_decorators = [Get('rubricScores')];
            _create_decorators = [Post('rubricScores')];
            _remove_decorators = [Delete('rubricScores/:id'), Roles('Admin', 'Faculty')];
            __esDecorate(this, null, _findAll_decorators, { kind: "method", name: "findAll", static: false, private: false, access: { has: obj => "findAll" in obj, get: obj => obj.findAll }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _create_decorators, { kind: "method", name: "create", static: false, private: false, access: { has: obj => "create" in obj, get: obj => obj.create }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _remove_decorators, { kind: "method", name: "remove", static: false, private: false, access: { has: obj => "remove" in obj, get: obj => obj.remove }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            SubmissionRubricScoresController = _classThis = _classDescriptor.value;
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
            return this.prisma.submissionRubricScore.findMany({ where });
        }
        async create(body, req) {
            const submissionId = toInteger(body.submissionId, 'submissionId');
            await assertFacultySubmission(this.prisma, submissionId, req);
            return this.prisma.submissionRubricScore.create({
                data: {
                    id: String(body.id ?? randomUUID()),
                    submissionId,
                    criterion: requiredString(body.criterion, 'criterion'),
                    score: decimal(body.score, 'score'),
                    maxScore: decimal(body.maxScore, 'maxScore'),
                    criterionId: body.criterionId == null ? undefined : String(body.criterionId),
                    courseOutcome: body.courseOutcome == null ? undefined : String(body.courseOutcome),
                },
            });
        }
        async remove(id, req) {
            const existing = await this.prisma.submissionRubricScore.findUnique({
                where: { id },
            });
            if (!existing)
                throw new NotFoundException('Rubric score not found.');
            await assertFacultySubmission(this.prisma, existing.submissionId, req);
            return this.prisma.submissionRubricScore.delete({ where: { id } });
        }
    };
    return SubmissionRubricScoresController = _classThis;
})();
export { SubmissionRubricScoresController };
