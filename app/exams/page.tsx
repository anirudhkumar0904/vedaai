'use client';

import { useState } from 'react';
import Extracting from '@/components/Extracting';
import Uploader from '@/components/Uploader';
import Workspace from '@/components/Workspace';
import { run, type Progress } from '@/lib/pipeline';
import type { Result } from '@/lib/types';

export default function ExamsPage() {
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(questionFiles: File[], answerFiles: File[]) {
    setError(null);
    setProgress({ stage: 'rasterising', percent: 3, note: 'This may take a while' });
    try {
      setResult(await run(questionFiles, answerFiles, setProgress));
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong reading those files.');
    } finally {
      setProgress(null);
    }
  }

  if (result) return <Workspace result={result} onReset={() => setResult(null)} />;
  if (progress) return <Extracting progress={progress} />;
  return <Uploader onStart={start} error={error} />;
}
