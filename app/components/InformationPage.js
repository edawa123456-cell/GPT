import DesktopNavigation from './DesktopInformationPage';
import PageContent from './LegacyMobileInformationPage';

// Only navigation differs. CSS selects it before paint, without remounting the page.
export default function InformationPage(props) {
  return (
    <PageContent {...props}>
      <DesktopNavigation {...props} />
    </PageContent>
  );
}
