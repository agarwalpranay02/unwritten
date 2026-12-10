import type { Metadata } from 'next';
import { InterviewCards } from '@/components/InterviewCards';

export const metadata: Metadata = { title: 'Answer a few cards, Unwritten' };

export default function InterviewPage() {
  return <InterviewCards />;
}
