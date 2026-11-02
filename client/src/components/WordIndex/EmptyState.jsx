import { Box, Text } from '@chakra-ui/react';

export default function EmptyState({ icon, title, description }) {
  return (
    <Box textAlign="center" py={14} px={4}>
      <Text fontSize="3xl" lineHeight="1" mb={3}>{icon}</Text>
      <Text fontWeight="semibold" color="gray.600" mb={1}>{title}</Text>
      <Text fontSize="sm" color="gray.400">{description}</Text>
    </Box>
  );
}
