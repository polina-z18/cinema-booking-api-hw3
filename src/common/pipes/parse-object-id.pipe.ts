import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { Types } from 'mongoose';

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (typeof value !== 'string' || !OBJECT_ID_REGEX.test(value) || !Types.ObjectId.isValid(value)) {
      throw new BadRequestException(
        `Invalid ObjectId format "${value}". Expected a 24-character hexadecimal string.`,
      );
    }
    return value;
  }
}
