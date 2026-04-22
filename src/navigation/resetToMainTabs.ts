import { CommonActions } from '@react-navigation/native';
import { RouteNames } from './routeNames';

const MAIN_TAB_ROUTES = [
  RouteNames.MyPrograms,
  RouteNames.Capability,
  RouteNames.InterviewSimulator,
  RouteNames.Results,
] as const;

export type MainTabRouteName = (typeof MAIN_TAB_ROUTES)[number];

/**
 * Replaces the entire root stack with MainTabs only, optionally selecting a tab.
 * Use after finishing a test / interview flow so hardware & browser "back" cannot
 * reopen SelectTest, Test, or run screens that were left in history.
 */
export function resetToMainTabs(
  navigation: { dispatch: (action: ReturnType<typeof CommonActions.reset>) => void },
  initialTab: MainTabRouteName = RouteNames.Capability,
) {
  const tabIndex = Math.max(
    0,
    MAIN_TAB_ROUTES.findIndex((name) => name === initialTab),
  );
  navigation.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [
        {
          name: 'MainTabs',
          state: {
            routes: MAIN_TAB_ROUTES.map((name) => ({ name })),
            index: tabIndex,
          },
        },
      ],
    }),
  );
}
