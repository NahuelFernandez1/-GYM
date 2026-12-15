package com.masgym.api.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class YouTubeTest {

    @Test
    void sacaElIdDeLosLinksDeYouTube() {
        assertThat(YouTube.idDeVideo("https://www.youtube.com/shorts/xOyg1f__U_Q?feature=share")).isEqualTo("xOyg1f__U_Q");
        assertThat(YouTube.idDeVideo("https://www.youtube.com/watch?v=jGzADU1FQOc")).isEqualTo("jGzADU1FQOc");
        assertThat(YouTube.idDeVideo("https://youtube.com/watch?feature=x&v=_6TvN7Q1IMQ&t=10")).isEqualTo("_6TvN7Q1IMQ");
        assertThat(YouTube.idDeVideo("https://youtu.be/jGzADU1FQOc?si=abc")).isEqualTo("jGzADU1FQOc");
        assertThat(YouTube.idDeVideo("m.youtube.com/watch?v=jGzADU1FQOc")).isEqualTo("jGzADU1FQOc");
        assertThat(YouTube.idDeVideo("https://www.youtube.com/embed/jGzADU1FQOc")).isEqualTo("jGzADU1FQOc");
        assertThat(YouTube.idDeVideo(" https://www.youtube.com/live/jGzADU1FQOc ")).isEqualTo("jGzADU1FQOc");
    }

    @Test
    void cualquierOtraCosaDaNull() {
        assertThat(YouTube.idDeVideo(null)).isNull();
        assertThat(YouTube.idDeVideo("")).isNull();
        assertThat(YouTube.idDeVideo("https://vimeo.com/123456")).isNull();
        assertThat(YouTube.idDeVideo("https://evil.com/watch?v=jGzADU1FQOc")).isNull();
        assertThat(YouTube.idDeVideo("https://youtube.com.evil.com/watch?v=jGzADU1FQOc")).isNull();
        assertThat(YouTube.idDeVideo("https://www.youtube.com/watch?v=corto")).isNull();
        assertThat(YouTube.idDeVideo("https://www.youtube.com/watch?v=jGzADU1FQOc\"><script>")).isNull();
        assertThat(YouTube.idDeVideo("javascript:alert(1)")).isNull();
    }
}
