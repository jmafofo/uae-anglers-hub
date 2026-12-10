import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ocean Sentinel — AI Fish Identification App for UAE Waters',
  description:
    'Ocean Sentinel is the free UAEAngler phone app: fishing spots with directions, the fish biting index, go fishing alerts and a catch log. Premium adds AI fish identification from a photo.',
};

export default function OceanSentinelLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
