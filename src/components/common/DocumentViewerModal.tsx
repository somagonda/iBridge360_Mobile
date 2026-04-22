import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { colors, typography } from '../../theme';
import { IconClose, IconAlertTriangle } from '../icons/EducationIcons';

type Props = {
  visible: boolean;
  url: string;
  fileName: string;
  onClose: () => void;
};

/**
 * Builds a viewer URL for common document types.
 * PDFs and Office files are routed through Google Docs Viewer so they open
 * inline inside the app — no download, no external browser required.
 */
function buildViewerUrl(rawUrl: string): string {
  if (!rawUrl) { return ''; }
  const lower = rawUrl.split('?')[0].toLowerCase();
  const needsViewer =
    lower.endsWith('.pdf') ||
    lower.endsWith('.doc')  || lower.endsWith('.docx') ||
    lower.endsWith('.xls')  || lower.endsWith('.xlsx') ||
    lower.endsWith('.ppt')  || lower.endsWith('.pptx');

  return needsViewer
    ? `https://docs.google.com/viewer?url=${encodeURIComponent(rawUrl)}&embedded=true`
    : rawUrl;
}

export function DocumentViewerModal({ visible, url, fileName, onClose }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(false);

  const viewerUrl = buildViewerUrl(url);

  const handleClose = () => {
    setLoading(true);
    setError(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent={false}
    >
      {/* statusBarTranslucent=false → Android reserves status-bar space automatically.
          No manual paddingTop needed; content never overlaps the status bar. */}
      <View style={s.safeArea}>

        {/* ── Header bar ── */}
        <View style={s.header}>
          <Pressable
            style={({ pressed }) => [s.closeBtn, pressed && s.closeBtnPressed]}
            onPress={handleClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <IconClose size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={s.headerTitle} numberOfLines={1}>
            {fileName || 'Document'}
          </Text>
          {/* spacer keeps the title centred */}
          <View style={s.headerRight} />
        </View>

        {/* ── WebView document viewer ── */}
        <View style={s.webviewWrap}>
          {error ? (
            <View style={s.errorWrap}>
              <IconAlertTriangle size={40} color={colors.error} />
              <Text style={s.errorTitle}>Could not load document</Text>
              <Text style={s.errorSub}>
                The file may not be publicly accessible or the viewer is unavailable.
              </Text>
              <Pressable
                style={s.retryBtn}
                onPress={() => { setError(false); setLoading(true); }}
              >
                <Text style={s.retryTxt}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <WebView
              key={viewerUrl}
              source={{ uri: viewerUrl }}
              style={s.webview}
              onLoadStart={() => { setLoading(true);  setError(false); }}
              onLoadEnd={()  => setLoading(false)}
              onError={()    => { setLoading(false);  setError(true);  }}
              onHttpError={(e) => {
                if (e.nativeEvent.statusCode >= 400) {
                  setLoading(false);
                  setError(true);
                }
              }}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              mixedContentMode="always"
            />
          )}

          {/* Loading overlay */}
          {loading && !error && (
            <View style={s.loadingOverlay}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={s.loadingTxt}>Loading document…</Text>
            </View>
          )}
        </View>

      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.dark },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dark,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.overlayWhiteLight,
  },
  closeBtn: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: colors.overlayWhiteLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  closeBtnPressed: { backgroundColor: colors.overlayWhiteMid },
  headerTitle: {
    flex: 1,
    fontFamily: typography.bold,
    fontSize: 14,
    color: colors.textInverse,
    textAlign: 'center',
  },
  headerRight: { width: 34 },

  webviewWrap: { flex: 1, backgroundColor: colors.surface, position: 'relative' },
  webview:     { flex: 1 },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingTxt: { fontFamily: typography.regular, fontSize: 14, color: colors.textSecondary },

  errorWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10,
  },
  errorTitle: { fontFamily: typography.bold,    fontSize: 16, color: colors.textPrimary },
  errorSub:   {
    fontFamily: typography.regular,
    fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19,
  },
  retryBtn: {
    marginTop: 8, backgroundColor: colors.primary, borderRadius: 8,
    paddingHorizontal: 20, paddingVertical: 10,
  },
  retryTxt: { fontFamily: typography.bold, fontSize: 14, color: colors.textInverse },
});
