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
var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
import { Injectable, ConflictException, NotFoundException, UnauthorizedException, BadRequestException, } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
let FacultyService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var FacultyService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            FacultyService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        constructor(prisma) {
            this.prisma = prisma;
        }
        // Admin: Create Faculty account and profile
        async create(dto) {
            const existingUser = await this.prisma.user.findUnique({
                where: { email: dto.email },
            });
            if (existingUser) {
                throw new ConflictException('Email is already registered.');
            }
            const department = await this.prisma.department.findUnique({
                where: { departmentId: dto.departmentId },
            });
            if (!department) {
                throw new NotFoundException('Department not found.');
            }
            const passwordHash = await bcrypt.hash(dto.password, 10);
            return this.prisma.$transaction(async (tx) => {
                const user = await tx.user.create({
                    data: {
                        email: dto.email,
                        passwordHash,
                        role: 'Faculty',
                    },
                });
                return tx.faculty.create({
                    data: {
                        userId: user.userId,
                        departmentId: dto.departmentId,
                        name: dto.name,
                    },
                    select: {
                        facultyId: true,
                        userId: true,
                        departmentId: true,
                        name: true,
                        department: true,
                    },
                });
            });
        }
        // Faculty: View own profile
        async findMyProfile(userId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
                include: {
                    department: true,
                },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            return faculty;
        }
        // Faculty: Update own name only
        async updateMyProfile(userId, dto) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            return this.prisma.faculty.update({
                where: { userId },
                data: {
                    ...(dto.name !== undefined && {
                        name: dto.name,
                    }),
                },
                include: {
                    department: true,
                },
            });
        }
        // Faculty: Change own password
        async changePassword(userId, currentPassword, newPassword, confirmPassword) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { userId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty profile not found.');
            }
            const user = await this.prisma.user.findUnique({
                where: { userId },
            });
            if (!user) {
                throw new NotFoundException('User account not found.');
            }
            if (newPassword !== confirmPassword) {
                throw new BadRequestException('New password and confirmation do not match.');
            }
            const passwordMatch = await bcrypt.compare(currentPassword, user.passwordHash);
            if (!passwordMatch) {
                throw new UnauthorizedException('Current password is incorrect.');
            }
            if (await bcrypt.compare(newPassword, user.passwordHash)) {
                throw new BadRequestException('New password must be different from your current password.');
            }
            const newPasswordHash = await bcrypt.hash(newPassword, 10);
            await this.prisma.user.update({
                where: { userId },
                data: {
                    passwordHash: newPasswordHash,
                },
            });
            return {
                message: 'Password changed successfully.',
            };
        }
        // Admin: View all Faculty members
        async findAll() {
            return this.prisma.faculty.findMany({
                include: {
                    department: true,
                },
                orderBy: {
                    facultyId: 'asc',
                },
            });
        }
        // Admin: View one Faculty member
        async findOne(facultyId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { facultyId },
                include: {
                    department: true,
                },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty not found.');
            }
            return faculty;
        }
        // Admin: Change a Faculty member's department
        async updateDepartment(facultyId, departmentId) {
            const faculty = await this.prisma.faculty.findUnique({
                where: { facultyId },
            });
            if (!faculty) {
                throw new NotFoundException('Faculty not found.');
            }
            const department = await this.prisma.department.findUnique({
                where: { departmentId },
            });
            if (!department) {
                throw new NotFoundException('Department not found.');
            }
            return this.prisma.faculty.update({
                where: { facultyId },
                data: {
                    departmentId,
                },
                include: {
                    department: true,
                },
            });
        }
    };
    return FacultyService = _classThis;
})();
export { FacultyService };
