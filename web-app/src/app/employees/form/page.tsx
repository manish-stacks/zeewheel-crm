'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyEmployeeFormRedirect() {
  const router = useRouter();
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    router.replace(id ? `/employees/${id}` : '/employees/new');
  }, [router]);
  return null;
}
