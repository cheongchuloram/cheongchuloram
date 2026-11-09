package com.syu.ccer.service;

@FunctionalInterface
interface KakaoApiCallBudget {
	boolean tryReserveCall();
}
