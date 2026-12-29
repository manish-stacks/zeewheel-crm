import { NextResponse } from 'next/server';
import { Lookup } from '@/lib/lookup';
import { handleApiError, requireUser } from '@/lib/perm';

export async function GET(req: Request) {
  try {
    const { user } = await requireUser();
    const { searchParams } = new URL(req.url);
    const kind = searchParams.get('kind');

    if (kind === 'models') {
      return NextResponse.json({ ok: true, items: await Lookup.models(Number(searchParams.get('brand_id') || 0)) });
    }
    if (kind === 'variants') {
      return NextResponse.json({ ok: true, items: await Lookup.variants(Number(searchParams.get('model_id') || 0)) });
    }

    const [
      branches,
      yards,
      sources,
      statuses,
      brands,
      fuels,
      transmissions,
      categories,
      paymentMethods,
      expenseCategories,
      roles,
      users,
      inspectors,
      assignable,
    ] = await Promise.all([
      Lookup.branches(),
      Lookup.yards(),
      Lookup.sources(),
      Lookup.statuses(),
      Lookup.brands(),
      Lookup.fuels(),
      Lookup.transmissions(),
      Lookup.categories(),
      Lookup.paymentMethods(),
      Lookup.expenseCategories(),
      Lookup.roles(),
      Lookup.users(),
      Lookup.users('inspections.create'),
      Lookup.assignable(user),
    ]);

    return NextResponse.json({
      ok: true,
      branches,
      yards,
      sources,
      statuses,
      brands,
      fuels,
      transmissions,
      categories,
      paymentMethods,
      expenseCategories,
      roles,
      users,
      inspectors,
      assignable,
      years: Lookup.years(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
