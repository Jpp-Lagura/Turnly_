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
import { Injectable, ConflictException, UnauthorizedException, NotFoundException, BadRequestException, } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
let AuthService = (() => {
    let _classDecorators = [Injectable()];
    let _classDescriptor;
    let _classExtraInitializers = [];
    let _classThis;
    var AuthService = class {
        static { _classThis = this; }
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(null) : void 0;
            __esDecorate(null, _classDescriptor = { value: _classThis }, _classDecorators, { kind: "class", name: _classThis.name, metadata: _metadata }, null, _classExtraInitializers);
            AuthService = _classThis = _classDescriptor.value;
            if (_metadata) Object.defineProperty(_classThis, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
            __runInitializers(_classThis, _classExtraInitializers);
        }
        prisma;
        jwtService;
        constructor(prisma, jwtService) {
            this.prisma = prisma;
            this.jwtService = jwtService;
        }
        async findAvailableDepartments() {
            return this.prisma.department.findMany({
                select: {
                    departmentId: true,
                    departmentName: true,
                    description: true,
                },
                orderBy: {
                    departmentName: 'asc',
                },
            });
        }
        async register(dto) {
            const role = dto.role === 'instructor' ? 'Faculty' : 'Student';
            const email = dto.email.trim().toLowerCase();
            const existingUser = await this.prisma.user.findUnique({ where: { email } });
            if (existingUser) {
                throw new ConflictException('Email is already registered.');
            }
            if (role === 'Student' && !dto.studentId?.trim()) {
                throw new BadRequestException('Student ID is required.');
            }
            if (role === 'Faculty' && !dto.department?.trim() && !dto.departmentId) {
                throw new BadRequestException('Department is required for instructor registration.');
            }
            const passwordHash = await bcrypt.hash(dto.password, 10);
            const departmentName = role === 'Faculty' ? dto.department?.trim() || 'General' : 'General';
            const registered = await this.prisma.$transaction(async (tx) => {
                const department = dto.departmentId
                    ? await tx.department.findUnique({
                        where: { departmentId: dto.departmentId },
                    })
                    : await tx.department.upsert({
                        where: { departmentName },
                        update: {},
                        create: { departmentName },
                    });
                if (!department) {
                    throw new NotFoundException('Selected department does not exist.');
                }
                const user = await tx.user.create({
                    data: {
                        email,
                        name: dto.name.trim(),
                        passwordHash,
                        role,
                    },
                });
                const profile = role === 'Student'
                    ? await tx.student.create({
                        data: {
                            userId: user.userId,
                            departmentId: department.departmentId,
                            name: dto.name.trim(),
                            studentNumber: dto.studentId?.trim(),
                        },
                    })
                    : await tx.faculty.create({
                        data: {
                            userId: user.userId,
                            departmentId: department.departmentId,
                            name: dto.name.trim(),
                        },
                    });
                return {
                    user,
                    profile,
                    department: department.departmentName,
                };
            });
            const frontendUser = {
                id: registered.user.userId,
                name: registered.profile.name,
                email: registered.user.email,
                role: role === 'Faculty' ? 'instructor' : 'student',
                studentId: role === 'Student' && 'studentNumber' in registered.profile
                    ? registered.profile.studentNumber
                    : '',
                department: registered.department,
                status: registered.user.status,
            };
            return {
                access_token: await this.jwtService.signAsync({
                    sub: registered.user.userId,
                    email: registered.user.email,
                    role: registered.user.role,
                }),
                user: frontendUser,
            };
        }
        async login(dto) {
            const email = dto.email.trim().toLowerCase();
            const user = email === 'admin'
                ? await this.prisma.user.findFirst({
                    where: { role: 'Admin' },
                    include: {
                        student: { include: { department: true } },
                        faculty: { include: { department: true } },
                    },
                })
                : await this.prisma.user.findUnique({
                    where: { email },
                    include: {
                        student: { include: { department: true } },
                        faculty: { include: { department: true } },
                    },
                });
            if (!user) {
                throw new UnauthorizedException('Invalid email or password');
            }
            const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
            if (!passwordMatch) {
                throw new UnauthorizedException('Invalid email or password');
            }
            if (user.status !== 'Active') {
                throw new UnauthorizedException('This account is inactive.');
            }
            const payload = {
                sub: user.userId,
                email: user.email,
                role: user.role,
            };
            return {
                access_token: await this.jwtService.signAsync(payload),
                user: {
                    id: user.userId,
                    name: user.name ?? user.student?.name ?? user.faculty?.name ?? user.email,
                    email: user.email,
                    role: user.role === 'Faculty' ? 'instructor' : user.role.toLowerCase(),
                    studentId: user.student?.studentNumber ?? '',
                    department: user.student?.department.departmentName ??
                        user.faculty?.department.departmentName ??
                        '',
                    status: user.status,
                },
            };
        }
    };
    return AuthService = _classThis;
})();
export { AuthService };
