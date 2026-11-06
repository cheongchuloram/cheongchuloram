
import { useEffect } from "react";
import "./SignupTerms.css";

const TERMS = {
    service: {
        title: "서비스 이용약관",
        sections: [
            {
                heading: "제1조 (목적)",
                text: "본 약관은 청출어람 팀이 개발한 오작교 서비스의 이용 조건과 사용자 및 운영자의 권리와 의무를 정하는 것을 목적으로 합니다."
            },
            {
                heading: "제2조 (서비스 내용)",
                text: "오작교는 여러 사용자의 출발 위치를 바탕으로 대중교통 이동 시간을 비교하고, 모임 장소 후보를 추천하는 서비스입니다. 사용자는 모임 방을 생성하고 구성원과 장소를 공유할 수 있습니다."
            },
            {
                heading: "제3조 (회원의 의무)",
                text: "사용자는 정확한 정보를 제공하고, 타인의 계정을 무단으로 사용하거나 서비스 운영을 방해해서는 안 됩니다."
            },
            {
                heading: "제4조 (장소 추천 안내)",
                text: "서비스가 제공하는 이동 시간과 추천 장소는 외부 지도 및 교통정보에 따라 달라질 수 있습니다. 실제 이동 전 최신 교통정보를 확인하시기 바랍니다."
            },
            {
                heading: "제5조 (서비스 변경)",
                text: "서비스는 개발 및 운영 상황에 따라 기능이 변경되거나 일시적으로 중단될 수 있으며, 중요한 변경 사항은 가능한 방법으로 안내합니다."
            },
            {
                heading: "제6조 (약관의 변경)",
                text: "약관을 변경하는 경우 변경 내용과 적용 시점을 사용자에게 안내합니다."
            }
        ]
    },
    privacy: {
        title: "개인정보 수집 및 이용 동의",
        sections: [
            {
                heading: "1. 수집 및 이용 목적",
                text: "회원 식별 및 계정 관리, 프로필 설정, 모임 방 참여, 출발 위치 기반 모임 장소 추천을 위해 개인정보를 이용합니다."
            },
            {
                heading: "2. 수집 항목",
                text: "필수: 이메일, 비밀번호, 닉네임, 서비스 이용을 위한 기본 위치 정보(주소 및 좌표). 선택: 프로필 이미지. 모임 기능 이용 시 사용자가 설정한 방별 출발 위치 및 모임 정보가 추가로 처리될 수 있습니다."
            },
            {
                heading: "3. 보유 및 이용 기간",
                text: "원칙적으로 회원 탈퇴 시까지 보유하며, 탈퇴 후에는 관련 법령에 따른 보존 의무가 있는 경우를 제외하고 삭제합니다. 실제 삭제 절차와 백업 데이터 보관 기간은 서비스 운영 정책에 따라 확정해야 합니다."
            },
            {
                heading: "4. 동의 거부 권리 및 불이익",
                text: "사용자는 개인정보 수집 및 이용에 동의하지 않을 권리가 있습니다. 다만 회원가입 및 모임 장소 추천에 필요한 필수 정보의 처리가 불가능하면 해당 서비스를 이용할 수 없습니다."
            },
            {
                heading: "5. 위치 정보 안내",
                text: "현재 위치 기능을 사용하는 경우 브라우저에서 위치 접근 권한을 요청합니다. 사용자가 권한을 허용한 경우에만 위치를 가져오며, 권한을 거부하면 주소 검색 등 다른 입력 방법을 이용할 수 있도록 할 예정입니다."
            }
        ]
    },
    marketing: {
        title: "마케팅 정보 수신 동의 (선택)",
        sections: [
            {
                heading: "1. 이용 목적",
                text: "오작교 서비스의 새로운 기능, 서비스 소식 및 이벤트를 안내하기 위한 선택적 동의입니다."
            },
            {
                heading: "2. 이용 항목 및 방법",
                text: "이메일 주소를 이용한 안내를 예정하고 있습니다. 실제 마케팅 안내 기능이 도입되는 경우 발송 방식과 운영 주체를 확정해야 합니다."
            },
            {
                heading: "3. 보유 및 이용 기간",
                text: "동의 철회 또는 회원 탈퇴 시까지 이용하는 것을 원칙으로 하며, 실제 운영 정책에 따라 확정해야 합니다."
            },
            {
                heading: "4. 동의 거부 및 철회",
                text: "동의를 거부하더라도 회원가입과 기본 서비스 이용에는 제한이 없습니다. 사용자는 언제든지 동의를 철회할 수 있어야 합니다."
            }
        ]
    }
};

export default function SignupTerms({ type, onClose }) {
    const terms = TERMS[type];

    useEffect(() => {
        if (!terms) return;

        const handleKeyDown = (event) => {
            if (event.key === "Escape") onClose();
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [terms, onClose]);

    if (!terms) return null;

    return (
        <div
            className="oj-terms-backdrop"
            onClick={onClose}
        >
            <div
                className="oj-terms-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="oj-terms-title"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="oj-terms-header">
                    <h2 id="oj-terms-title">{terms.title}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="약관 닫기"
                    >
                        ×
                    </button>
                </div>

                <div className="oj-terms-body">
                    {terms.sections.map((section) => (
                        <section key={section.heading}>
                            <h3>{section.heading}</h3>
                            <p>{section.text}</p>
                        </section>
                    ))}
                </div>

                <div className="oj-terms-footer">
                    <button type="button" onClick={onClose}>
                        확인
                    </button>
                </div>
            </div>
        </div>
    );
}
