import React from 'react';
import { Calendar } from 'lucide-react';
import WorkInProgress from '../components/common/WorkInProgress';

export default function EventsPage() {
  return (
    <WorkInProgress
      icon={Calendar}
      title="Campus Events & Competitions"
      subtitle="Work in Progress — Coming Soon to GBUverse"
      description="We are crafting the university events hub for hackathons, workshops, Euphoria fests, and digital e-ticket passes. Check back soon!"
    />
  );
}
