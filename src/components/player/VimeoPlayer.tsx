import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import WebView from 'react-native-webview';
import { getVimeoId } from '../../utils/vimeoUtils';
import { IconVideo, IconAlertTriangle } from '../icons/EducationIcons';

export function VimeoPlayer({
  videoUrl,
  thumbnail,
  disableForwardSeek = false,
  onProgress,
  onEnded,
}: {
  videoUrl: string;
  thumbnail?: string;
  /** Prevent seeking past the furthest watched position (first-time watch) */
  disableForwardSeek?: boolean;
  onProgress?: (seconds: number) => void;
  onEnded?: () => void;
}) {
  const vimeoId = getVimeoId(videoUrl);
  const [showThumb, setShowThumb] = useState(true);
  const [webReady, setWebReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setShowThumb(true);
    setWebReady(false);
    setHasError(false);
  }, [videoUrl]);

  const thumbUrl: string | null =
    (thumbnail && thumbnail.length > 0 ? thumbnail : null) ??
    (vimeoId ? `https://i.vimeocdn.com/video/${vimeoId}_640.jpg` : null);

  // The original working HTML — autoplay=1 + mediaPlaybackRequiresUserAction=false
  // causes the video to start loading/playing as soon as the WebView mounts.
  // We keep the WebView always mounted (hidden under the thumbnail) so by the time
  // the user taps, it is already playing. Tapping just removes the overlay.
  const html = useMemo(() => vimeoId ? `<!DOCTYPE html>
<html style="margin:0;padding:0;width:100%;height:100%;background:#000">
<head>
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
</head>
<body style="margin:0;padding:0;width:100%;height:100%;background:#000">
  <iframe
    id="vp"
    src="https://player.vimeo.com/video/${vimeoId}?autoplay=1&playsinline=1&title=0&byline=0&portrait=0&api=1"
    width="100%"
    height="100%"
    frameborder="0"
    allow="autoplay; fullscreen; picture-in-picture"
    allowfullscreen
    style="display:block;border:none">
  </iframe>
  <script src="https://player.vimeo.com/api/player.js"></script>
  <script>
    var player = new Vimeo.Player(document.getElementById('vp'));
    var maxReached = 0;
    var lastTime   = 0;
    var blockSeek  = ${disableForwardSeek ? 'true' : 'false'};

    player.on('play', function(){
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'playing'}));
    });

    player.on('timeupdate', function(d){
      var s = d.seconds || 0;
      // Only advance maxReached during normal sequential playback (jump < 2s).
      // This prevents a forward seek from updating maxReached before 'seeked' fires.
      if (s - lastTime >= 0 && s - lastTime < 2) {
        if (s > maxReached) maxReached = s;
      }
      lastTime = s;
      window.ReactNativeWebView.postMessage(
        JSON.stringify({type:'progress', seconds: Math.floor(s)})
      );
    });

    player.on('seeked', function(d){
      var seekTo = d.seconds || 0;
      if (blockSeek && seekTo > maxReached + 1) {
        // Snap back and immediately resume — setCurrentTime pauses the player
        player.setCurrentTime(maxReached).then(function(){
          player.play();
        });
        window.ReactNativeWebView.postMessage(JSON.stringify({type:'seekBlocked'}));
      }
    });

    player.on('ended', function(){
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'ended'}));
    });
  </script>
</body>
</html>` : '', [vimeoId, disableForwardSeek]);

  if (!vimeoId) {
    return (
      <View style={styles.container}>
        <View style={styles.centerIconWrap}>
          <IconVideo size={48} color="rgba(255,255,255,0.35)" />
        </View>
        <Text style={styles.centerTitle}>Video not available</Text>
        <Text style={styles.centerSub}>This video cannot be played in-app.</Text>
      </View>
    );
  }

  if (hasError) {
    return (
      <View style={styles.container}>
        <View style={styles.centerIconWrap}>
          <IconAlertTriangle size={44} color="#F59E0B" />
        </View>
        <Text style={styles.centerTitle}>Error loading video</Text>
        <TouchableOpacity style={styles.retryBtn}
          onPress={() => { setHasError(false); setShowThumb(true); }}>
          <Text style={styles.retryTxt}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.playerWrap}>

      {/* WebView ALWAYS mounted — autoplay=1 kicks in immediately on mount.
          By the time the user taps the thumbnail, the video is already playing. */}
      <WebView
        source={{ html, baseUrl: 'https://player.vimeo.com' }}
        style={styles.webview}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        onLoadEnd={() => {
          setWebReady(true);
          setShowThumb(false);
        }}
        onError={() => setHasError(true)}
        onMessage={(event) => {
          try {
            const d = JSON.parse(event.nativeEvent.data) as { type: string; seconds?: number };
            if (d.type === 'playing') setShowThumb(false);   // auto-reveal when video starts
            if (d.type === 'progress' && typeof d.seconds === 'number') onProgress?.(d.seconds);
            if (d.type === 'ended') onEnded?.();
          } catch { /* ignore */ }
        }}
      />

      {/* Thumbnail — hides the black loading state.
          Tap simply removes the overlay to reveal the already-playing video. */}
      {showThumb && (
        <TouchableOpacity
          style={styles.thumbOverlay}
          activeOpacity={1}
          onPress={() => setShowThumb(false)}
        >
          {thumbUrl ? (
            <Image source={{ uri: thumbUrl }} style={styles.thumbImg} resizeMode="cover" />
          ) : (
            <View style={styles.thumbFallback} />
          )}
          <View style={styles.scrim} />
          <View style={styles.playCircle}>
            <ActivityIndicator color="#0D1B2E" size="small" />
          </View>
        </TouchableOpacity>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  playerWrap: {
    flex: 1,
    backgroundColor: '#000',
  },
  webview: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000',
  },
  container: {
    flex: 1,
    backgroundColor: '#0D1B2E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  thumbOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
  },
  thumbFallback: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#1A2E4A',
  },
  scrim: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  playCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  playTri: { fontSize: 20, color: '#0D1B2E', marginLeft: 3 },
  centerIconWrap: { marginBottom: 8, alignItems: 'center' },
  centerTitle: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 4, textAlign: 'center' },
  centerSub: { color: 'rgba(255,255,255,0.55)', fontSize: 12, textAlign: 'center', marginBottom: 16 },
  retryBtn: {
    marginTop: 12, paddingHorizontal: 20, paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  retryTxt: { color: '#fff', fontSize: 13, fontWeight: '600' },
});
