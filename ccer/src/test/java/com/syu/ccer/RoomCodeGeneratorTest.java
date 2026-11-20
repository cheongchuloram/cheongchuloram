
package com.syu.ccer;

import com.syu.ccer.util.RoomCodeGenerator;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RoomCodeGeneratorTest {

    @Test
    void testGenerateCode() {
        String code = RoomCodeGenerator.generate();

        System.out.println("생성된 방 코드: " + code);

        assertTrue(code.matches("[0-9]{6}"));
    }
}
