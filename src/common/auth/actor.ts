import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export type ActorIdentity = { id: string; role: UserRole };
export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext): ActorIdentity => {
  return context.switchToHttp().getRequest<{ actor: ActorIdentity }>().actor;
});
