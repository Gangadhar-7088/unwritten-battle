"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

function TornamentRedirectInner() {
  const params = useParams();
  const router = useRouter();

  useEffect(() => {
    if (params.id) {
      router.replace(`/tournament/${params.id}`);
    }
  }, [params.id, router]);

  return (
    <div className="min-h-screen flex items-center justify-center text-gray-400">
      Redirecting to tournament page...
    </div>
  );
}

export default function TornamentRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-gray-400">
          Loading...
        </div>
      }
    >
      <TornamentRedirectInner />
    </Suspense>
  );
}
