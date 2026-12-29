'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import EmployeeProfileView from '@/components/EmployeeProfileView';

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <EmployeeProfileView empId={id} />;
}
