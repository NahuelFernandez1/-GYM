import React from 'react';
import { Box, Dialog, DialogTitle, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

/**
 * Video de YouTube del ejercicio. Solo recibe el ID (lo saca el backend del link que
 * cargo el profe), asi que la pagina nunca embebe una direccion cualquiera.
 * youtube-nocookie: no deja cookies hasta que se reproduce.
 */
const VideoDialog: React.FC<{ video: { id: string; titulo: string } | null; onClose: () => void }> = ({ video, onClose }) => {
  const idValido = video && /^[A-Za-z0-9_-]{11}$/.test(video.id);
  return (
    <Dialog open={!!video} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1, py: 1.25 }}>
        <Typography sx={{ flex: 1, fontWeight: 700 }} noWrap>{video?.titulo}</Typography>
        <IconButton aria-label="Cerrar" onClick={onClose}><CloseIcon /></IconButton>
      </DialogTitle>
      {idValido && (
        <Box sx={{ position: 'relative', width: '100%', aspectRatio: '9 / 16', maxHeight: '75dvh', bgcolor: '#000' }}>
          <Box
            component="iframe"
            src={`https://www.youtube-nocookie.com/embed/${video!.id}?rel=0&playsinline=1&modestbranding=1`}
            title={video!.titulo}
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
          />
        </Box>
      )}
    </Dialog>
  );
};

export default VideoDialog;
