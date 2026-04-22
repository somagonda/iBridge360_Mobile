import React, { Component, ErrorInfo, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { strings } from '../../constants/strings/en';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { reportError } from '../../utils/error/reportError';
import { sanitizeForLog } from '../../utils/error/sanitizeForLog';

type Props = { children: ReactNode };

type State = { hasError: boolean; message: string };

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError(error, { componentStack: sanitizeForLog(info.componentStack) });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View style={styles.container} accessibilityRole="alert">
          <Text style={styles.title}>{strings.common.somethingWentWrong}</Text>
          {__DEV__ ? (
            <Text style={styles.detail}>{this.state.message}</Text>
          ) : null}
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.errorSurface,
  },
  title: {
    ...typography.title,
    color: colors.error,
  },
  detail: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});
