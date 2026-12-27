'use client';

import dynamic from 'next/dynamic';

export const HomeEntry = dynamic(() => import('@/components/home/HomeDashboard'));
