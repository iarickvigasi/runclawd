'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';

export function CreateInstanceButton() {
  return (
    <Link href="/deploy">
      <Button>
        <Plus className="mr-2 h-4 w-4" />
        Create Instance
      </Button>
    </Link>
  );
}
