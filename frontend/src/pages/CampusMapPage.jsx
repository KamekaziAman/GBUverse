import React from 'react';
import { MapPin } from 'lucide-react';
import WorkInProgress from '../components/common/WorkInProgress';

export default function CampusMapPage() {
  return (
    <WorkInProgress
      icon={MapPin}
      title="Interactive Campus Map"
      subtitle="Work in Progress — Coming Soon to GBUverse"
      description="We are mapping Gautam Buddha University's 511-acre campus including SOICT, Central Library, Dhyan Kendra, hostels, and food courts. Check back soon!"
    />
  );
}
