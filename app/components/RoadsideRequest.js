import DesktopNavigation from './DesktopRoadsideRequest';
import PageContent from './LegacyMobileRoadsideRequest';

// Only navigation differs. CSS selects it before paint, without remounting the page.
export default function RoadsideRequest(props) {
  return (
    <PageContent {...props}>
      <DesktopNavigation {...props} />
    </PageContent>
  );
}
