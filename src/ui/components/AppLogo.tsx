import { Box } from '@rocket.chat/fuselage';

// images/icon.svg is copied from build/icon-source.svg by `yarn build-icons`.
export const AppLogo = () => (
  <Box display='flex' alignItems='center' justifyContent='center'>
    <img src='images/icon.svg' alt='' width={48} height={48} />
    <Box is='span' fontScale='h2' color='default' marginInlineStart={12}>
      Ignition Liftoff
    </Box>
  </Box>
);
