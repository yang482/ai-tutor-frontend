import { type QueryKey, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text } from 'react-native';

export interface ProblemImageSource {
  queryKey: QueryKey;
  queryFn: (context: { signal: AbortSignal }) => Promise<Blob | null>;
}

/** Shows a problem photo fetched with the account's credentials. */
export function ProblemImage({ source }: { source: ProblemImageSource }) {
  const image = useQuery({
    queryKey: source.queryKey,
    queryFn: source.queryFn,
    staleTime: Infinity,
  });
  const [preview, setPreview] = useState<{ blob: Blob; uri: string }>();
  const blob = image.data;
  const [failedBlob, setFailedBlob] = useState<Blob>();

  useEffect(() => {
    if (!blob) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreview({ blob, uri: reader.result });
      }
    };
    reader.onerror = () => setFailedBlob(blob);
    reader.readAsDataURL(blob);
    return () => {
      reader.onload = null;
      reader.onerror = null;
    };
  }, [blob]);

  if (image.isError || (blob && failedBlob === blob)) {
    return <Text>문제 사진을 불러오지 못했어요.</Text>;
  }
  if (image.isPending || (blob && preview?.blob !== blob)) {
    return <ActivityIndicator accessibilityLabel="문제 사진 불러오는 중" />;
  }
  if (!blob || !preview) {
    return null;
  }
  return (
    <Image
      accessibilityLabel="업로드한 문제 사진"
      source={{ uri: preview.uri }}
      onError={() => setFailedBlob(blob)}
      resizeMode="contain"
      style={styles.image}
    />
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: 240 },
});
