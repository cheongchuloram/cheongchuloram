
package com.syu.ccer.controller;

import com.syu.ccer.dto.MidpointRequest;
import com.syu.ccer.service.MidpointService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/midpoints")
public class MidpointController {

    private final MidpointService midpointService;

    public MidpointController(MidpointService midpointService) {
        this.midpointService = midpointService;
    }

    @PostMapping("/recommend")
    public List<MidpointService.CandidateResult> recommend(
            @Valid @RequestBody MidpointRequest request
    ) {
        return midpointService.recommend(request);
    }
}
