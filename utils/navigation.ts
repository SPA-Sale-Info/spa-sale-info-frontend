/**
 * utils/navigation.ts - 사이트 안에서의 이동 기록
 *
 * 브라우저는 "지금 이 화면이 뒤로 가기로 열렸는지", "이전 화면이 우리 사이트인지"를 알려 주지 않습니다.
 * 두 가지를 직접 세어 아래 두 곳에서 씁니다.
 * - pages/index.tsx: 뒤로 가기로 돌아왔을 때만 보던 목록과 스크롤 위치를 되살립니다.
 * - components/TopBar.tsx: 사이트 안에서 왔으면 이전 화면으로, 검색·공유 링크로 바로 왔으면 홈으로 보냅니다.
 *
 * 화면을 다시 그릴 필요가 없는 값이라 React 상태가 아닌 모듈 변수로 둡니다.
 */
import Router from 'next/router';

export const navigation = {
  /** 뒤로/앞으로 가기로 화면이 바뀌는 중이면 true */
  isPop: false,
  /** 사이트에 들어온 뒤 지나온 화면 수. 0이면 이전 화면이 우리 사이트가 아닙니다. */
  depth: 0,
};

/** pages/_app.tsx가 처음 뜰 때 한 번 부릅니다. */
export function trackNavigation(): () => void {
  // 브라우저의 뒤로/앞으로 버튼을 누르면 화면이 바뀌기 전에 불립니다. true를 돌려주면 평소처럼 이동합니다.
  Router.beforePopState(() => {
    navigation.isPop = true;
    return true;
  });
  const onDone = (_url: string, { shallow }: { shallow: boolean }) => {
    // shallow는 같은 화면에서 주소의 필터만 바뀐 경우라 세지 않습니다.
    // ponytail: 앞으로 가기도 한 칸 뒤로 센 것으로 칩니다. 적게 세면 홈으로 보낼 뿐이라 안전합니다.
    if (!shallow) navigation.depth = Math.max(0, navigation.depth + (navigation.isPop ? -1 : 1));
    navigation.isPop = false;
  };
  const onError = () => { navigation.isPop = false; };
  Router.events.on('routeChangeComplete', onDone);
  Router.events.on('routeChangeError', onError);
  return () => {
    Router.events.off('routeChangeComplete', onDone);
    Router.events.off('routeChangeError', onError);
  };
}
