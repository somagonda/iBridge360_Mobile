import { Video, getVideoMetaData } from 'react-native-compressor';

export type CompressIntroProgress = (pct0to99: number) => void;

/**
 * Shrink intro video before upload (server has size limits; smaller files fail less on FFmpeg).
 * Falls back to the original URI if compression throws.
 */
export async function compressIntroVideoForUpload(
  fileUri: string,
  onProgress?: CompressIntroProgress,
): Promise<{
  uri: string;
  compressed: boolean;
  metaBefore?: { size?: number; duration?: number; width?: number; height?: number; extension?: string };
  metaAfter?: { size?: number; duration?: number; width?: number; height?: number; extension?: string };
}> {
  const normalized = fileUri.startsWith('file://') ? fileUri : `file://${fileUri}`;
  try {
    const metaBefore = await getVideoMetaData(normalized).catch(() => undefined);

    const out = await Video.compress(
      normalized,
      {
        compressionMethod: 'auto',
        maxSize: 720,
        minimumFileSizeForCompress: 0,
      },
      (p) => {
        onProgress?.(Math.min(99, Math.round(Number(p) * 100)));
      },
    );

    const uri = typeof out === 'string' && out.startsWith('file://') ? out : `file://${out}`;
    const metaAfter = await getVideoMetaData(uri).catch(() => undefined);

    /* global __DEV__ */
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[AIComm][STRICT] compressIntroVideo ok', {
        inTail: normalized.slice(-64),
        outTail: uri.slice(-64),
        metaBefore,
        metaAfter,
      });
    }

    return { uri, compressed: true, metaBefore, metaAfter };
  } catch (e) {
    /* global __DEV__ */
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[AIComm][STRICT] compressIntroVideo fallback (original URI)', {
        inTail: normalized.slice(-64),
        err: String(e),
      });
    }
    return { uri: normalized, compressed: false };
  }
}
