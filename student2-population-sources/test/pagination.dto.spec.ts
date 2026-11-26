
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  PaginationDto,
  paginationMeta,
} from '../src/common/pagination.dto';

describe('PaginationDto', () => {
  it('uses default page and limit values', async () => {
    const dto = plainToInstance(PaginationDto, {});

    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('transforms string query values into numbers', async () => {
    const dto = plainToInstance(PaginationDto, {
      page: '2',
      limit: '50',
    });

    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(50);

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects page values below 1', async () => {
    const dto = plainToInstance(PaginationDto, {
      page: '0',
    });

    const errors = await validate(dto);

    expect(errors.some(error => error.property === 'page')).toBe(true);
  });

  it('rejects limit values above 100', async () => {
    const dto = plainToInstance(PaginationDto, {
      limit: '101',
    });

    const errors = await validate(dto);

    expect(errors.some(error => error.property === 'limit')).toBe(true);
  });

  it('calculates pagination metadata correctly', () => {
    expect(paginationMeta(2, 10, 25)).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
  });

  it('returns zero pages when there are no records', () => {
    expect(paginationMeta(1, 20, 0)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  });
});
